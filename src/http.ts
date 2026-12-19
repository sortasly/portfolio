import {
	brotliCompressSync,
	createBrotliCompress,
	createGzip,
	gzipSync,
	constants as zlibConstants,
} from "node:zlib";

export const securityHeaders = {
	"referrer-policy": "strict-origin-when-cross-origin",
	"x-content-type-options": "nosniff",
	"x-frame-options": "DENY",
	"permissions-policy":
		"camera=(), geolocation=(), microphone=(), payment=(), usb=()",
} as const;

export const COMPRESSION_MIN_BYTES = 1024;

export type ContentEncoding = "br" | "gzip";

const COMPRESSIBLE_TYPES = new Set([
	"text/html",
	"text/css",
	"text/plain",
	"text/javascript",
	"application/javascript",
	"application/json",
	"application/xml",
	"image/svg+xml",
]);

export function etagMatches(header: string | null, etag: string): boolean {
	if (!header || !etag) return false;
	const normalize = (value: string) => value.trim().replace(/^W\//i, "");
	const target = normalize(etag);
	return header.split(",").some((token) => {
		const candidate = token.trim();
		return candidate === "*" || normalize(candidate) === target;
	});
}

export function encodingEtag(etag: string, encoding: ContentEncoding): string {
	const match = etag.match(/^(W\/)?"(.*)"$/);
	if (!match) return etag;
	return `${match[1] ?? ""}"${match[2]}-${encoding}"`;
}

export function appendVary(headers: Headers, value: string): void {
	const current = headers.get("vary");
	if (!current) {
		headers.set("vary", value);
		return;
	}
	const parts = current
		.split(",")
		.map((part) => part.trim())
		.filter(Boolean);
	const lower = value.toLowerCase();
	if (parts.some((part) => part === "*" || part.toLowerCase() === lower)) {
		return;
	}
	headers.set("vary", [...parts, value].join(", "));
}

export function isCompressibleContentType(contentType: string | null): boolean {
	if (!contentType) return false;
	const mediaType = contentType.split(";", 1)[0]?.trim().toLowerCase() ?? "";
	return COMPRESSIBLE_TYPES.has(mediaType);
}

function parseQValue(params: string[]): number {
	for (const param of params) {
		const [rawKey, rawVal] = param.split("=");
		if (rawKey?.trim().toLowerCase() === "q") {
			if (rawVal === undefined) return 0;
			const parsed = Number(rawVal.trim());
			if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) return 0;
			return parsed;
		}
	}
	return 1;
}

/**
 * Negotiates `br` (preferred) or `gzip` based on `Accept-Encoding` q-values.
 * Returns `null` when neither encoding is acceptable (e.g. `identity`).
 */
export function negotiateEncoding(
	acceptEncoding: string | null,
): ContentEncoding | null {
	if (!acceptEncoding) return null;
	let brQ: number | undefined;
	let gzipQ: number | undefined;
	let wildcardQ: number | undefined;

	for (const item of acceptEncoding.split(",")) {
		const parts = item
			.split(";")
			.map((part) => part.trim())
			.filter(Boolean);
		const coding = parts[0]?.toLowerCase();
		if (!coding) continue;
		const q = parseQValue(parts.slice(1));
		if (coding === "br") brQ = q;
		else if (coding === "gzip") gzipQ = q;
		else if (coding === "*") wildcardQ = q;
	}

	const effectiveBr = brQ ?? wildcardQ ?? 0;
	const effectiveGzip = gzipQ ?? wildcardQ ?? 0;

	if (effectiveBr <= 0 && effectiveGzip <= 0) return null;
	return effectiveBr >= effectiveGzip ? "br" : "gzip";
}

export function compressBuffer(
	input: Uint8Array,
	encoding: ContentEncoding,
): Uint8Array<ArrayBuffer> {
	const compressed =
		encoding === "br"
			? brotliCompressSync(input, {
					params: {
						[zlibConstants.BROTLI_PARAM_QUALITY]: 4,
					},
				})
			: gzipSync(input, { level: 6 });
	return new Uint8Array(compressed);
}

export function compressStream(
	stream: ReadableStream<Uint8Array>,
	encoding: ContentEncoding,
): ReadableStream<Uint8Array> {
	const compressor =
		encoding === "br"
			? createBrotliCompress({
					params: {
						[zlibConstants.BROTLI_PARAM_QUALITY]: 4,
					},
				})
			: createGzip({ level: 6 });
	const reader = stream.getReader();
	let closed = false;

	return new ReadableStream<Uint8Array>({
		start(controller) {
			compressor.on("data", (chunk: Buffer) => {
				if (closed) return;
				controller.enqueue(new Uint8Array(chunk));
			});
			compressor.on("end", () => {
				if (closed) return;
				closed = true;
				controller.close();
			});
			compressor.on("error", (error) => {
				if (closed) return;
				closed = true;
				controller.error(error);
			});

			(async () => {
				try {
					while (!closed) {
						const { done, value } = await reader.read();
						if (done) {
							if (!closed) compressor.end();
							break;
						}
						if (value && value.byteLength > 0 && !closed) {
							if (!compressor.write(value)) {
								await new Promise<void>((resolve) => {
									compressor.once("drain", resolve);
									compressor.once("close", resolve);
								});
							}
						}
					}
				} catch (error) {
					if (!closed) {
						compressor.destroy(
							error instanceof Error ? error : new Error(String(error)),
						);
					}
					void reader.cancel(error).catch(() => {});
				}
			})();
		},
		cancel(reason) {
			closed = true;
			compressor.destroy();
			return reader.cancel(reason);
		},
	});
}

export function compressTextResponse(
	request: Request | undefined,
	body: string | null,
	status: number,
	headersInit: HeadersInit,
): Response {
	const headers = new Headers(headersInit);
	const isCompressible =
		status >= 200 &&
		status !== 204 &&
		status !== 304 &&
		!headers.has("content-encoding") &&
		isCompressibleContentType(headers.get("content-type"));

	if (isCompressible) {
		appendVary(headers, "Accept-Encoding");
	}

	if (body === null || request?.method === "HEAD") {
		return new Response(null, { status, headers });
	}

	const bytes = Buffer.from(body, "utf8");
	if (isCompressible && bytes.byteLength >= COMPRESSION_MIN_BYTES) {
		const encoding = negotiateEncoding(
			request?.headers.get("accept-encoding") ?? null,
		);
		if (encoding) {
			const compressed = compressBuffer(bytes, encoding);
			headers.set("content-encoding", encoding);
			headers.set("content-length", String(compressed.byteLength));
			return new Response(compressed, { status, headers });
		}
	}

	headers.set("content-length", String(bytes.byteLength));
	return new Response(bytes, { status, headers });
}
