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
import { routes } from "../app/router";
import config from "../config";
import { buildClient, loadClientAssets } from "../scripts/build-client";
import { createContactHandler, redisLimiter } from "./contact";
import { etagMatches, securityHeaders } from "./http";
import { handleScript } from "./scripts";

type ContactHandler = (request: Request, peerIp: string) => Promise<Response>;

export interface ServerOptions {
	port?: number;
	production?: boolean;
	assets?: ClientAssets;
	content?: ContentService;
	contact?: ContactHandler;
}

const documentContentSecurityPolicy = [
	"default-src 'self'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
	"object-src 'none'",
	"script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
	"style-src 'self' 'unsafe-inline'",
	"font-src 'self'",
	"img-src 'self' data: https:",
	"connect-src 'self' https://challenges.cloudflare.com",
	"frame-src https://challenges.cloudflare.com",
].join("; ");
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
) {
	return new Response(body, {
		status,
		headers: {
			...securityHeaders,
			"content-type": "text/plain; charset=utf-8",
			...extraHeaders,
		},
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

function json(value: unknown, status = 200) {
	return Response.json(value, {
		status,
		headers: { ...securityHeaders, "cache-control": "no-store" },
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
) {
	if (request.method !== "GET" && request.method !== "HEAD") {
		return text("Method not allowed", 405, { allow: "GET, HEAD" });
	}
	let pathname: string;
	try {
		pathname = decodeURIComponent(
			new URL(request.url).pathname.slice(prefix.length),
		);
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
	const etag = `W/"${fileStat.size.toString(16)}-${Math.trunc(fileStat.mtimeMs).toString(16)}"`;
	const headers = {
		...securityHeaders,
		"cache-control": immutable
			? "public, max-age=31536000, immutable"
			: "public, max-age=0, must-revalidate",
		etag,
	};
	if (etagMatches(request.headers.get("if-none-match"), etag)) {
		return new Response(null, { status: 304, headers });
	}
	const file = Bun.file(filename);
	return new Response(request.method === "HEAD" ? null : file, {
		headers: {
			...headers,
			"content-type": file.type,
			"content-length": String(fileStat.size),
		},
	});
}

async function documentResponse(request: Request, content: ContentService) {
	const requestContext = new RouterContextProvider();
	requestContext.set(contentContext, content);
	const context = await staticHandler.query(request, { requestContext });
	if (context instanceof Response) return withSecurityHeaders(context);

	const headers = new Headers({
		...securityHeaders,
		"content-security-policy": documentContentSecurityPolicy,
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
	if (request.method === "HEAD")
		return new Response(null, { status: context.statusCode, headers });

	let status = context.statusCode;
	const router = createStaticRouter(staticHandler.dataRoutes, context);
	const body = await renderToReadableStream(
		<StrictMode>
			<StaticRouterProvider router={router} context={context} />
		</StrictMode>,
		{
			signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
			onError(error) {
				status = 500;
				console.error(error);
			},
		},
	);
	if (isbot(request.headers.get("user-agent") ?? "")) await body.allReady;
	return new Response(body, { status, headers });
}

export async function startServer(options: ServerOptions = {}) {
	const production = options.production ?? Bun.env.NODE_ENV === "production";
	const assets =
		options.assets ??
		(production ? await loadClientAssets() : await buildClient(false));
	const content = options.content ?? createContentService(assets);
	const contact = options.contact ?? createContact();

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
			"/api/config": { GET: () => json(config) },
			"/api/content/bootstrap": {
				GET: async (request) => json(await content.bootstrap(request.signal)),
			},
			"/api/content/projects": {
				GET: async (request) => json(await content.projects(request.signal)),
			},
			"/api/content/projects/:slug": {
				GET: async (request) => {
					const project = await content.project(
						request.params.slug,
						request.signal,
					);
					return project
						? json(project)
						: json({ message: "Project not found" }, 404);
				},
			},
			"/api/content/notes": {
				GET: async (request) => json(await content.notes(request.signal)),
			},
			"/api/content/notes/:slug": {
				GET: async (request) => {
					const note = await content.note(request.params.slug, request.signal);
					return note ? json(note) : json({ message: "Note not found" }, 404);
				},
			},
			"/api/content/contact": {
				GET: async (request) => json(await content.contact(request.signal)),
			},
			"/assets/*": (request) =>
				assetResponse(request, "./build/client", "/assets/", production),
			"/public/*": (request) =>
				assetResponse(request, "./public", "/public/", false),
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
				return text(request.method === "HEAD" ? null : token, 200, {
					"cache-control": "no-store",
				});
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
				return new Response(request.method === "HEAD" ? null : body, {
					headers: {
						...securityHeaders,
						"cache-control": "public, max-age=300",
						"content-type": "application/xml; charset=utf-8",
					},
				});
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
