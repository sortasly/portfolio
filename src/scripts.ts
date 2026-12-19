import { etagMatches, securityHeaders } from "./http";

const SCRIPTS_BASE =
	"https://raw.githubusercontent.com/sortasly/scripts/refs/heads/main/lib/";

/**
 * One path segment, optionally nested one directory deep so that setup.sh can
 * fetch its component modules from `setup/<name>.sh`. A dot is only allowed as
 * the extension separator, so `..` and dotfiles are rejected and no traversal
 * can be expressed.
 */
const VALID_NAME = /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)?(?:\.[a-zA-Z0-9]+)?$/;

const HIT_TTL_MS = 5 * 60_000;
const MISS_TTL_MS = 30_000;
const FETCH_TIMEOUT_MS = 5_000;
const MAX_BYTES = 512 * 1024;
const MAX_CACHE_ENTRIES = 128;

export type ScriptFetcher = (
	input: string | URL | Request,
	init?: RequestInit,
) => Promise<Response>;

export interface ScriptHandlerOptions {
	fetcher?: ScriptFetcher;
	now?: () => number;
	maxCacheEntries?: number;
}

type CacheEntry = {
	body: string;
	byteLength: number;
	etag: string;
	expires: number;
	status: number;
};

function errorResponse(body: string, status: number, allow?: string) {
	return new Response(body, {
		status,
		headers: {
			...securityHeaders,
			"cache-control": "no-store",
			"content-type": "text/plain; charset=utf-8",
			...(allow ? { allow } : {}),
		},
	});
}

async function readBodyWithinLimit(
	response: Response,
	maxBytes: number,
): Promise<string | null> {
	const declared = response.headers.get("content-length");
	if (declared !== null) {
		const size = Number(declared);
		if (Number.isFinite(size) && size > maxBytes) {
			await response.body?.cancel();
			return null;
		}
	}
	const reader = response.body?.getReader();
	if (!reader) return "";
	const chunks: Uint8Array[] = [];
	let size = 0;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > maxBytes) {
				await reader.cancel();
				return null;
			}
			chunks.push(value);
		}
	} finally {
		reader.releaseLock();
	}
	return Buffer.concat(chunks).toString("utf8");
}

export function createScriptHandler(options: ScriptHandlerOptions = {}) {
	const fetcher = options.fetcher ?? fetch;
	const now = options.now ?? Date.now;
	const maxCacheEntries = Math.max(
		1,
		options.maxCacheEntries ?? MAX_CACHE_ENTRIES,
	);
	const cache = new Map<string, CacheEntry>();
	const inflight = new Map<string, Promise<CacheEntry>>();

	function storeEntry(file: string, entry: CacheEntry) {
		const timestamp = now();
		cache.delete(file);
		if (cache.size >= maxCacheEntries) {
			for (const [key, cached] of cache) {
				if (cached.expires <= timestamp) cache.delete(key);
			}
		}
		while (cache.size >= maxCacheEntries) {
			const oldest = cache.keys().next().value;
			if (oldest === undefined) break;
			cache.delete(oldest);
		}
		cache.set(file, entry);
	}

	async function fetchScript(file: string): Promise<CacheEntry> {
		let response: Response;

		try {
			response = await fetcher(`${SCRIPTS_BASE}${file}`, {
				headers: { accept: "text/plain" },
				signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
			});
		} catch {
			return {
				body: "Upstream unavailable",
				byteLength: 0,
				etag: "",
				expires: now() + MISS_TTL_MS,
				status: 502,
			};
		}

		if (response.status === 404) {
			await response.body?.cancel();
			return {
				body: "Not found",
				byteLength: 0,
				etag: "",
				expires: now() + MISS_TTL_MS,
				status: 404,
			};
		}

		if (!response.ok) {
			await response.body?.cancel();
			return {
				body: "Upstream error",
				byteLength: 0,
				etag: "",
				expires: now() + MISS_TTL_MS,
				status: 502,
			};
		}

		const body = await readBodyWithinLimit(response, MAX_BYTES);
		if (body === null) {
			return {
				body: "Script too large",
				byteLength: 0,
				etag: "",
				expires: now() + MISS_TTL_MS,
				status: 502,
			};
		}

		return {
			body,
			byteLength: Buffer.byteLength(body, "utf8"),
			etag: `"${Bun.hash(body).toString(16)}"`,
			expires: now() + HIT_TTL_MS,
			status: 200,
		};
	}

	async function loadScript(file: string): Promise<CacheEntry> {
		const cached = cache.get(file);
		if (cached && cached.expires > now()) {
			cache.delete(file);
			cache.set(file, cached);
			return cached;
		}
		if (cached) cache.delete(file);

		// Collapse concurrent misses for the same file into one upstream request.
		const pending = inflight.get(file);
		if (pending) return pending;

		const request = fetchScript(file)
			.then((entry) => {
				storeEntry(file, entry);
				return entry;
			})
			.finally(() => inflight.delete(file));

		inflight.set(file, request);
		return request;
	}

	return async function handle(
		file: string,
		request: Request,
	): Promise<Response> {
		if (request.method !== "GET" && request.method !== "HEAD") {
			return errorResponse("Method not allowed", 405, "GET, HEAD");
		}
		if (!VALID_NAME.test(file)) {
			return errorResponse("Invalid script name", 400);
		}

		const entry = await loadScript(file);

		if (entry.status !== 200) {
			return errorResponse(
				request.method === "HEAD" ? "" : entry.body,
				entry.status,
			);
		}

		const headers = {
			...securityHeaders,
			"cache-control": "public, max-age=300, must-revalidate",
			"content-type": "text/plain; charset=utf-8",
			etag: entry.etag,
		};

		if (etagMatches(request.headers.get("if-none-match"), entry.etag)) {
			return new Response(null, { status: 304, headers });
		}

		return new Response(request.method === "HEAD" ? null : entry.body, {
			headers: {
				...headers,
				"content-length": String(entry.byteLength),
			},
		});
	};
}

export const handleScript = createScriptHandler();
