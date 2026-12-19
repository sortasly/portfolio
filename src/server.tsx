import { stat } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { isbot } from "isbot";
import { StrictMode } from "react";
import { renderToReadableStream } from "react-dom/server";
import {
	createStaticHandler,
	createStaticRouter,
	RouterContextProvider,
	StaticRouterProvider,
} from "react-router";
import { createContentService } from "../app/content.server";
import {
	type ClientAssets,
	contentContext,
	type ContentService,
} from "../app/lib/content-context";
import { NonceContext } from "../app/lib/nonce-context";
import { routes } from "../app/router";
import config from "../config";
import { buildClient, loadClientAssets } from "../scripts/build-client";
import { computePublicAssetHashes, getPublicAssetVersion } from "./assets";
import { createContactHandler, redisLimiter } from "./contact";
import {
	appendVary,
	COMPRESSION_MIN_BYTES,
	compressBuffer,
	compressStream,
	compressTextResponse,
	encodingEtag,
	etagMatches,
	isCompressibleContentType,
	negotiateEncoding,
	securityHeaders,
} from "./http";
import { createLiveStatusHandler } from "./live-status";
import { handleScript } from "./scripts";

type ContactHandler = (request: Request, peerIp: string) => Promise<Response>;
type LiveStatusHandler = (request?: Request) => Promise<Response>;

export interface ServerOptions {
	port?: number;
	production?: boolean;
	assets?: ClientAssets;
	publicAssets?: Record<string, string>;
	content?: ContentService;
	contact?: ContactHandler;
	liveStatus?: LiveStatusHandler;
}

function generateNonce(): string {
	const bytes = new Uint8Array(16);
	crypto.getRandomValues(bytes);
	return Buffer.from(bytes).toString("base64");
}

function buildDocumentContentSecurityPolicy(nonce: string): string {
	return [
		"default-src 'self'",
		"base-uri 'self'",
		"form-action 'self'",
		"frame-ancestors 'none'",
		"object-src 'none'",
		`script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com`,
		"style-src 'self' 'unsafe-inline'",
		"font-src 'self'",
		"img-src 'self' data: https:",
		"connect-src 'self' https://challenges.cloudflare.com",
		"frame-src 'self' https://challenges.cloudflare.com",
	].join("; ");
}
const staticHandler = createStaticHandler(routes);

function escapeXml(value: string) {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&apos;");
}

function withSecurityHeaders(response: Response): Response {
	const headers = new Headers(response.headers);
	for (const [name, value] of Object.entries(securityHeaders)) {
		if (!headers.has(name)) headers.set(name, value);
	}
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

function text(
	body: string | null,
	status = 200,
	extraHeaders: Record<string, string> = {},
	request?: Request,
) {
	return compressTextResponse(request, body, status, {
		...securityHeaders,
		"content-type": "text/plain; charset=utf-8",
		...extraHeaders,
	});
}

function redirectResponse(location: string, status = 308) {
	return new Response(null, {
		status,
		headers: { ...securityHeaders, location },
	});
}

function resolvePort(value: string | undefined): number {
	if (!value) return 3000;
	const parsed = Number(value);
	if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
		throw new Error(`Invalid PORT value: ${value}`);
	}
	return parsed;
}

function json(value: unknown, status = 200, request?: Request) {
	return compressTextResponse(request, JSON.stringify(value), status, {
		...securityHeaders,
		"cache-control": "no-store",
		"content-type": "application/json; charset=utf-8",
	});
}

function createContact(): ContactHandler {
	return createContactHandler(
		{
			secret: Bun.env.TURNSTILE_SECRET_KEY ?? "",
			webhook: Bun.env.DISCORD_WEBHOOK_URL ?? "",
			origins: (Bun.env.CONTACT_ORIGINS ?? "")
				.split(",")
				.map((origin) => origin.trim())
				.filter(Boolean),
			railway: !!Bun.env.RAILWAY_ENVIRONMENT_ID,
		},
		Bun.env.CONTACT_REDIS_URL
			? redisLimiter(Bun.env.CONTACT_REDIS_URL)
			: async () => {
					throw new Error("Redis is required");
				},
	);
}

async function assetResponse(
	request: Request,
	directory: string,
	prefix: string,
	immutable: boolean,
	publicAssets?: Record<string, string>,
) {
	if (request.method !== "GET" && request.method !== "HEAD") {
		return text("Method not allowed", 405, { allow: "GET, HEAD" });
	}
	const url = new URL(request.url);
	let pathname: string;
	try {
		pathname = decodeURIComponent(url.pathname.slice(prefix.length));
	} catch {
		return text("Invalid asset path", 400);
	}
	if (!pathname || pathname.includes("\0") || pathname.includes("\\")) {
		return text("Not found", 404);
	}
	const root = resolve(directory);
	const filename = resolve(root, pathname);
	const inside = relative(root, filename);
	if (
		inside === ".." ||
		inside.startsWith("../") ||
		inside.startsWith("..\\") ||
		isAbsolute(inside)
	) {
		return text("Invalid asset path", 400);
	}
	let fileStat: Awaited<ReturnType<typeof stat>>;
	try {
		fileStat = await stat(filename);
		if (!fileStat.isFile()) return text("Not found", 404);
	} catch (error) {
		if (
			(error as NodeJS.ErrnoException).code === "ENOENT" ||
			(error as NodeJS.ErrnoException).code === "ENOTDIR"
		) {
			return text("Not found", 404);
		}
		throw error;
	}

	const isPublic = prefix === "/public/";
	let effectiveImmutable = immutable;
	if (isPublic && publicAssets) {
		const encodedWebPath =
			prefix + pathname.split("/").map(encodeURIComponent).join("/");
		const expectedVersion = getPublicAssetVersion(encodedWebPath, publicAssets);
		const requestedVersion = url.searchParams.get("v");
		if (expectedVersion && requestedVersion === expectedVersion) {
			effectiveImmutable = true;
		}
	}

	const file = Bun.file(filename);
	const baseEtag = `W/"${fileStat.size.toString(16)}-${Math.trunc(fileStat.mtimeMs).toString(16)}"`;
	const headers = new Headers({
		...securityHeaders,
		"cache-control": effectiveImmutable
			? "public, max-age=31536000, immutable"
			: "public, max-age=0, must-revalidate",
	});
	// Allow same-origin framing of public PDFs for the inline resume viewer modal.
	if (isPublic && pathname.toLowerCase().endsWith(".pdf")) {
		headers.set("x-frame-options", "SAMEORIGIN");
		headers.set("content-security-policy", "frame-ancestors 'self'");
	}

	const compressible =
		isCompressibleContentType(file.type) &&
		fileStat.size >= COMPRESSION_MIN_BYTES;
	const encoding = compressible
		? negotiateEncoding(request.headers.get("accept-encoding"))
		: null;
	if (compressible) {
		appendVary(headers, "Accept-Encoding");
	}
	const etag = encoding ? encodingEtag(baseEtag, encoding) : baseEtag;
	headers.set("etag", etag);

	if (etagMatches(request.headers.get("if-none-match"), etag)) {
		return new Response(null, { status: 304, headers });
	}

	headers.set("content-type", file.type);
	if (request.method === "HEAD") {
		headers.set("etag", baseEtag);
		headers.set("content-length", String(fileStat.size));
		return new Response(null, { headers });
	}
	if (encoding) {
		const compressed = compressBuffer(
			new Uint8Array(await file.arrayBuffer()),
			encoding,
		);
		headers.set("content-encoding", encoding);
		headers.set("content-length", String(compressed.byteLength));
		return new Response(compressed, { headers });
	}
	headers.set("content-length", String(fileStat.size));
	return new Response(file, { headers });
}

async function documentResponse(request: Request, content: ContentService) {
	const requestContext = new RouterContextProvider();
	requestContext.set(contentContext, content);
	const context = await staticHandler.query(request, { requestContext });
	if (context instanceof Response) return withSecurityHeaders(context);

	const nonce = generateNonce();
	const headers = new Headers({
		...securityHeaders,
		"content-security-policy": buildDocumentContentSecurityPolicy(nonce),
		"content-type": "text/html; charset=utf-8",
		"cache-control": "no-store",
	});
	for (const match of context.matches) {
		const loaderHeaders = context.loaderHeaders[match.route.id];
		const actionHeaders = context.actionHeaders[match.route.id];
		for (const source of [loaderHeaders, actionHeaders]) {
			source?.forEach((value, name) => {
				headers.set(name, value);
			});
		}
	}
	appendVary(headers, "Accept-Encoding");
	if (request.method === "HEAD") {
		return new Response(null, { status: context.statusCode, headers });
	}

	let status = context.statusCode;
	const router = createStaticRouter(staticHandler.dataRoutes, context);
	const body = await renderToReadableStream(
		<StrictMode>
			<NonceContext.Provider value={nonce}>
				<StaticRouterProvider router={router} context={context} nonce={nonce} />
			</NonceContext.Provider>
		</StrictMode>,
		{
			nonce,
			signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
			onError(error) {
				status = 500;
				console.error(error);
			},
		},
	);
	if (isbot(request.headers.get("user-agent") ?? "")) await body.allReady;

	const encoding =
		request.method === "GET"
			? negotiateEncoding(request.headers.get("accept-encoding"))
			: null;
	if (encoding) {
		headers.set("content-encoding", encoding);
		headers.delete("content-length");
		return new Response(compressStream(body, encoding), { status, headers });
	}
	return new Response(body, { status, headers });
}

export async function startServer(options: ServerOptions = {}) {
	const production = options.production ?? Bun.env.NODE_ENV === "production";
	const assets =
		options.assets ??
		(production ? await loadClientAssets() : await buildClient(false));
	const publicAssets =
		options.publicAssets ?? (await computePublicAssetHashes("./public"));
	const content =
		options.content ?? createContentService(assets, publicAssets);
	const contact = options.contact ?? createContact();
	const liveStatus = options.liveStatus ?? createLiveStatusHandler();

	return Bun.serve({
		port: options.port ?? resolvePort(Bun.env.PORT),
		development: false,
		maxRequestBodySize: 16384,
		idleTimeout: 30,
		routes: {
			"/api/contact": {
				POST: (request, server) =>
					contact(request, server.requestIP(request)?.address ?? ""),
			},
			"/api/live-status": {
				GET: (request) => liveStatus(request),
				HEAD: (request) => liveStatus(request),
			},
			"/api/config": { GET: (request) => json(config, 200, request) },
			"/api/content/bootstrap": {
				GET: async (request) =>
					json(await content.bootstrap(request.signal), 200, request),
			},
			"/api/content/projects": {
				GET: async (request) =>
					json(await content.projects(request.signal), 200, request),
			},
			"/api/content/projects/:slug": {
				GET: async (request) => {
					const project = await content.project(
						request.params.slug,
						request.signal,
					);
					return project
						? json(project, 200, request)
						: json({ message: "Project not found" }, 404, request);
				},
			},
			"/api/content/notes": {
				GET: async (request) =>
					json(await content.notes(request.signal), 200, request),
			},
			"/api/content/notes/:slug": {
				GET: async (request) => {
					const note = await content.note(request.params.slug, request.signal);
					return note
						? json(note, 200, request)
						: json({ message: "Note not found" }, 404, request);
				},
			},
			"/api/content/contact": {
				GET: async (request) =>
					json(await content.contact(request.signal), 200, request),
			},
			"/assets/*": (request) =>
				assetResponse(request, "./build/client", "/assets/", production),
			"/public/*": (request) =>
				assetResponse(request, "./public", "/public/", false, publicAssets),
			"/scripts/*": (request) =>
				handleScript(
					new URL(request.url).pathname.slice("/scripts/".length),
					request,
				),
			"/favicon.ico": (request) => {
				const avatar = config.profile.avatar.url.trim();
				if (avatar && avatar !== "/favicon.ico") {
					return new Response(null, {
						status: 302,
						headers: {
							...securityHeaders,
							"cache-control": "public, max-age=300",
							location: avatar,
						},
					});
				}
				const file = Bun.file("./public/img/favicon.ico");
				return new Response(request.method === "HEAD" ? null : file, {
					headers: {
						...securityHeaders,
						"cache-control": "public, max-age=3600",
						"content-type": file.type,
					},
				});
			},
			"/.well-known/cf-2fa-verify.txt": (request) => {
				const token = Bun.env.CF_TEMP_TOKEN ?? "";
				if (!token)
					return text("Not found", 404, { "cache-control": "no-store" });
				return text(
					request.method === "HEAD" ? null : token,
					200,
					{ "cache-control": "no-store" },
					request,
				);
			},
			"/index.html": (request) =>
				redirectResponse(`/${new URL(request.url).search}`),
			"/work": (request) =>
				redirectResponse(`/projects${new URL(request.url).search}`),
			"/robots.txt": (request) =>
				text(
					request.method === "HEAD"
						? null
						: `User-agent: *\nAllow: /\nSitemap: ${new URL("/sitemap.xml", config.site.url).href}\n`,
					200,
					{ "cache-control": "public, max-age=300" },
					request,
				),
			"/sitemap.xml": async (request) => {
				const notes = await content.notes(request.signal);
				const projects = await content.projects(request.signal);
				const paths = [
					"/",
					"/about",
					"/tools",
					"/projects",
					...projects.map((project) => `/projects/${project.slug}`),
					"/notes",
					...notes.map((note) => `/notes/${note.slug}`),
					"/contact",
				];
				const urls = paths
					.map(
						(path) =>
							`<url><loc>${escapeXml(new URL(path, config.site.url).href)}</loc></url>`,
					)
					.join("");
				const body = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
				return compressTextResponse(
					request,
					request.method === "HEAD" ? null : body,
					200,
					{
						...securityHeaders,
						"cache-control": "public, max-age=300",
						"content-type": "application/xml; charset=utf-8",
					},
				);
			},
		},
		fetch: (request) => documentResponse(request, content),
		error(error) {
			console.error(error);
			return text("Internal server error", 500, {
				"cache-control": "no-store",
			});
		},
	});
}

if (import.meta.main) {
	const server = await startServer();
	console.log(`Portfolio online at ${server.url}`);
	let stopping = false;
	const stop = async () => {
		if (stopping) return;
		stopping = true;
		await server.stop(true);
		process.exit(0);
	};
	process.on("SIGINT", stop);
	process.on("SIGTERM", stop);
}
