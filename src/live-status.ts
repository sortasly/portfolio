import { securityHeaders } from "./http";

export interface LiveStatus {
	discord: {
		memberCount: number;
		onlineCount: number | null;
	} | null;
	keyzori: {
		stars: number | null;
		latestRelease: {
			tag: string;
			url: string;
			publishedAt: string | null;
		} | null;
		v2UpdatedAt: string | null;
	} | null;
	fetchedAt: string;
}

export interface LiveStatusOptions {
	fetcher?: typeof fetch;
	successTtlMs?: number;
	failureTtlMs?: number;
	timeoutMs?: number;
	githubToken?: string;
	now?: () => number;
}

const DEFAULT_SUCCESS_TTL_MS = 10 * 60 * 1000;
const DEFAULT_FAILURE_TTL_MS = 2 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 3_000;

const DISCORD_INVITE_URL =
	"https://discord.com/api/v9/invites/snibbi?with_counts=true";
const KEYZORI_REPO_URL = "https://api.github.com/repos/keyzori/Keyzori";
const KEYZORI_RELEASE_URL =
	"https://api.github.com/repos/keyzori/Keyzori/releases/latest";
const KEYZORI_V2_BRANCH_URL =
	"https://api.github.com/repos/keyzori/Keyzori/branches/v2";

function isNonNegativeNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function isSafeHttpsUrl(value: unknown): value is string {
	if (typeof value !== "string") return false;
	try {
		return new URL(value).protocol === "https:";
	} catch {
		return false;
	}
}

async function fetchJson(
	fetcher: typeof fetch,
	url: string,
	timeoutMs: number,
	headers: Record<string, string> = {},
): Promise<{ status: number; data: unknown } | null> {
	try {
		const response = await fetcher(url, {
			method: "GET",
			headers,
			signal: AbortSignal.timeout(timeoutMs),
		});
		if (response.status === 404) return { status: 404, data: null };
		if (!response.ok) return null;
		return { status: response.status, data: await response.json() };
	} catch {
		return null;
	}
}

async function fetchDiscordStatus(
	fetcher: typeof fetch,
	timeoutMs: number,
): Promise<LiveStatus["discord"]> {
	const result = await fetchJson(fetcher, DISCORD_INVITE_URL, timeoutMs, {
		accept: "application/json",
	});
	if (result?.status !== 200 || !isRecord(result.data)) return null;
	const memberCount = result.data.approximate_member_count;
	if (!isNonNegativeNumber(memberCount)) return null;
	const presenceCount = result.data.approximate_presence_count;
	return {
		memberCount,
		onlineCount: isNonNegativeNumber(presenceCount) ? presenceCount : null,
	};
}

async function fetchKeyzoriStatus(
	fetcher: typeof fetch,
	timeoutMs: number,
	githubToken?: string,
): Promise<LiveStatus["keyzori"]> {
	const headers: Record<string, string> = {
		accept: "application/vnd.github+json",
		"user-agent": "sortasly-portfolio",
	};
	if (githubToken) {
		headers.authorization = `Bearer ${githubToken}`;
	}

	const [repoResult, releaseResult, branchResult] = await Promise.all([
		fetchJson(fetcher, KEYZORI_REPO_URL, timeoutMs, headers),
		fetchJson(fetcher, KEYZORI_RELEASE_URL, timeoutMs, headers),
		fetchJson(fetcher, KEYZORI_V2_BRANCH_URL, timeoutMs, headers),
	]);

	let stars: number | null = null;
	if (repoResult?.status === 200 && isRecord(repoResult.data)) {
		if (isNonNegativeNumber(repoResult.data.stargazers_count)) {
			stars = repoResult.data.stargazers_count;
		}
	}

	let latestRelease: NonNullable<LiveStatus["keyzori"]>["latestRelease"] = null;
	if (releaseResult?.status === 200 && isRecord(releaseResult.data)) {
		const {
			tag_name: tag,
			html_url: url,
			published_at: publishedAt,
		} = releaseResult.data;
		if (typeof tag === "string" && tag.trim() && isSafeHttpsUrl(url)) {
			latestRelease = {
				tag: tag.trim(),
				url,
				publishedAt: typeof publishedAt === "string" ? publishedAt : null,
			};
		}
	}

	let v2UpdatedAt: string | null = null;
	if (branchResult?.status === 200 && isRecord(branchResult.data)) {
		const commit = branchResult.data.commit;
		if (isRecord(commit) && isRecord(commit.commit)) {
			const committer = commit.commit.committer;
			const author = commit.commit.author;
			if (isRecord(committer) && typeof committer.date === "string") {
				v2UpdatedAt = committer.date;
			} else if (isRecord(author) && typeof author.date === "string") {
				v2UpdatedAt = author.date;
			}
		}
	}

	if (stars === null && latestRelease === null && v2UpdatedAt === null) {
		// Treat a 404 release as a valid empty release only if repo or branch responded.
		if (repoResult === null && branchResult === null) return null;
		if (
			releaseResult === null ||
			(releaseResult.status !== 404 && releaseResult.status !== 200)
		) {
			return null;
		}
	}

	return { stars, latestRelease, v2UpdatedAt };
}

export function createLiveStatusHandler(options: LiveStatusOptions = {}) {
	const fetcher = options.fetcher ?? fetch;
	const successTtlMs = options.successTtlMs ?? DEFAULT_SUCCESS_TTL_MS;
	const failureTtlMs = options.failureTtlMs ?? DEFAULT_FAILURE_TTL_MS;
	const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
	const githubToken =
		options.githubToken?.trim() || Bun.env.GITHUB_TOKEN?.trim() || undefined;
	const now = options.now ?? Date.now;

	let cached: { value: LiveStatus; expiresAt: number } | null = null;
	let inFlight: Promise<LiveStatus> | null = null;

	async function loadStatus(): Promise<LiveStatus> {
		try {
			const [discord, keyzori] = await Promise.all([
				fetchDiscordStatus(fetcher, timeoutMs),
				fetchKeyzoriStatus(fetcher, timeoutMs, githubToken),
			]);
			const value: LiveStatus = {
				discord,
				keyzori,
				fetchedAt: new Date(now()).toISOString(),
			};
			const complete = discord !== null && keyzori !== null;
			cached = {
				value,
				expiresAt: now() + (complete ? successTtlMs : failureTtlMs),
			};
			return value;
		} catch {
			const fallback: LiveStatus = {
				discord: null,
				keyzori: null,
				fetchedAt: new Date(now()).toISOString(),
			};
			cached = { value: fallback, expiresAt: now() + failureTtlMs };
			return fallback;
		}
	}

	async function getStatus(): Promise<LiveStatus> {
		if (cached && now() < cached.expiresAt) return cached.value;
		if (!inFlight) {
			inFlight = loadStatus().finally(() => {
				inFlight = null;
			});
		}
		return inFlight;
	}

	return async (request?: Request): Promise<Response> => {
		const status = await getStatus();
		const headers = {
			...securityHeaders,
			"cache-control": "public, max-age=300",
			"content-type": "application/json; charset=utf-8",
		};
		if (request?.method === "HEAD") {
			return new Response(null, { status: 200, headers });
		}
		return new Response(JSON.stringify(status), { status: 200, headers });
	};
}
