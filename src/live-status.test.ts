import { describe, expect, test } from "bun:test";
import { createLiveStatusHandler, type LiveStatus } from "./live-status";

function jsonResponse(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});
}

describe("live status API", () => {
	test("aggregates Discord and Keyzori metrics and caches successful results", async () => {
		let calls = 0;
		let time = 1_700_000_000_000;
		const seenAuthHeaders: Array<string | null> = [];
		const fetcher = (async (input, init) => {
			calls += 1;
			const url = String(input);
			if (url.includes("discord.com")) {
				return jsonResponse({
					approximate_member_count: 142,
					approximate_presence_count: 37,
				});
			}
			seenAuthHeaders.push(new Headers(init?.headers).get("authorization"));
			if (url.endsWith("/repos/keyzori/Keyzori")) {
				return jsonResponse({ stargazers_count: 25 });
			}
			if (url.endsWith("/releases/latest")) {
				return jsonResponse({
					tag_name: "v1.4.0",
					html_url: "https://github.com/keyzori/Keyzori/releases/tag/v1.4.0",
					published_at: "2026-11-01T12:00:00Z",
				});
			}
			if (url.endsWith("/branches/v2")) {
				return jsonResponse({
					commit: {
						commit: {
							committer: { date: "2026-12-10T08:30:00Z" },
						},
					},
				});
			}
			return new Response(null, { status: 404 });
		}) as typeof fetch;

		const handler = createLiveStatusHandler({
			fetcher,
			githubToken: "test-token",
			successTtlMs: 10 * 60 * 1000,
			failureTtlMs: 2 * 60 * 1000,
			now: () => time,
		});

		const first = await handler();
		expect(first.status).toBe(200);
		expect(first.headers.get("cache-control")).toBe("public, max-age=300");
		expect(first.headers.get("x-content-type-options")).toBe("nosniff");
		expect(first.headers.get("x-frame-options")).toBe("DENY");
		const data = (await first.json()) as LiveStatus;
		expect(data).toEqual({
			discord: { memberCount: 142, onlineCount: 37 },
			keyzori: {
				stars: 25,
				latestRelease: {
					tag: "v1.4.0",
					url: "https://github.com/keyzori/Keyzori/releases/tag/v1.4.0",
					publishedAt: "2026-11-01T12:00:00Z",
				},
				v2UpdatedAt: "2026-12-10T08:30:00Z",
			},
			fetchedAt: new Date(time).toISOString(),
		});
		expect(seenAuthHeaders).toEqual([
			"Bearer test-token",
			"Bearer test-token",
			"Bearer test-token",
		]);
		expect(calls).toBe(4);

		// Within TTL, cached response is reused.
		time += 5 * 60 * 1000;
		const second = await handler();
		expect(await second.json()).toEqual(data);
		expect(calls).toBe(4);

		// After TTL expires, upstream is queried again.
		time += 6 * 60 * 1000;
		const third = await handler();
		expect(((await third.json()) as LiveStatus).fetchedAt).toBe(
			new Date(time).toISOString(),
		);
		expect(calls).toBe(8);
	});

	test("handles 404 latest release gracefully and uses shorter failure TTL on errors", async () => {
		let calls = 0;
		let time = 1_700_000_000_000;
		const fetcher = (async (input) => {
			calls += 1;
			const url = String(input);
			if (url.includes("discord.com")) {
				return new Response("rate limited", { status: 429 });
			}
			if (url.endsWith("/repos/keyzori/Keyzori")) {
				return jsonResponse({ stargazers_count: 10 });
			}
			if (url.endsWith("/releases/latest")) {
				return new Response(null, { status: 404 });
			}
			if (url.endsWith("/branches/v2")) {
				return jsonResponse({
					commit: {
						commit: {
							author: { date: "2026-12-01T00:00:00Z" },
						},
					},
				});
			}
			return new Response(null, { status: 500 });
		}) as typeof fetch;

		const handler = createLiveStatusHandler({
			fetcher,
			successTtlMs: 10 * 60 * 1000,
			failureTtlMs: 2 * 60 * 1000,
			now: () => time,
		});

		const first = await handler();
		expect(first.status).toBe(200);
		expect(await first.json()).toEqual({
			discord: null,
			keyzori: {
				stars: 10,
				latestRelease: null,
				v2UpdatedAt: "2026-12-01T00:00:00Z",
			},
			fetchedAt: new Date(time).toISOString(),
		});
		expect(calls).toBe(4);

		// Partial failure uses 2 min TTL.
		time += 60 * 1000;
		await handler();
		expect(calls).toBe(4);

		time += 2 * 60 * 1000;
		await handler();
		expect(calls).toBe(8);
	});

	test("never throws 500 when all upstream requests fail or time out", async () => {
		const fetcher = (async () => {
			throw new DOMException("Timed out", "TimeoutError");
		}) as unknown as typeof fetch;

		const handler = createLiveStatusHandler({
			fetcher,
			timeoutMs: 50,
		});
		const response = await handler();
		expect(response.status).toBe(200);
		const data = (await response.json()) as LiveStatus;
		expect(data.discord).toBeNull();
		expect(data.keyzori).toBeNull();
		expect(data.fetchedAt).toBeTruthy();

		const head = await handler(
			new Request("http://localhost/api/live-status", { method: "HEAD" }),
		);
		expect(head.status).toBe(200);
		expect(await head.text()).toBe("");
	});
});
