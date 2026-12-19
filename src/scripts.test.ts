import { describe, expect, test } from "bun:test";
import { createScriptHandler } from "./scripts";

const get = (path = "setup.sh", headers: Record<string, string> = {}) =>
	new Request(`https://sortasly.com/scripts/${path}`, { headers });

describe("script proxy handler", () => {
	test("rejects unsupported methods and invalid script names without fetching", async () => {
		let calls = 0;
		const handle = createScriptHandler({
			fetcher: (async () => {
				calls++;
				return new Response("echo ok");
			}) as typeof fetch,
		});

		const post = await handle(
			"setup.sh",
			new Request("https://sortasly.com/scripts/setup.sh", { method: "POST" }),
		);
		expect(post.status).toBe(405);
		expect(post.headers.get("allow")).toBe("GET, HEAD");
		expect(post.headers.get("x-content-type-options")).toBe("nosniff");
		expect(post.headers.get("referrer-policy")).toBe(
			"strict-origin-when-cross-origin",
		);

		for (const bad of [
			"",
			"../secret",
			".env",
			"a/b/c.sh",
			"setup..sh",
			"setup%2esh",
			"setup.sh?x=1",
		]) {
			const response = await handle(bad, get(bad));
			expect(response.status, bad).toBe(400);
			expect(response.headers.get("cache-control")).toBe("no-store");
			expect(response.headers.get("x-content-type-options")).toBe("nosniff");
		}
		expect(calls).toBe(0);
	});

	test("serves scripts with security headers, supports HEAD, ETag 304, and coalesces concurrent misses", async () => {
		let calls = 0;
		const scriptBody = "#!/usr/bin/env bash\necho hello\n";
		const handle = createScriptHandler({
			fetcher: (async () => {
				calls++;
				await Bun.sleep(10);
				return new Response(scriptBody);
			}) as typeof fetch,
		});

		const [first, second] = await Promise.all([
			handle("setup/install.sh", get("setup/install.sh")),
			handle("setup/install.sh", get("setup/install.sh")),
		]);
		expect(calls).toBe(1);
		expect(first.status).toBe(200);
		expect(second.status).toBe(200);
		expect(await first.text()).toBe(scriptBody);
		expect(first.headers.get("content-length")).toBe(
			String(Buffer.byteLength(scriptBody, "utf8")),
		);
		expect(first.headers.get("x-content-type-options")).toBe("nosniff");
		expect(first.headers.get("referrer-policy")).toBe(
			"strict-origin-when-cross-origin",
		);
		expect(first.headers.get("x-frame-options")).toBe("DENY");

		const etag = first.headers.get("etag") ?? "";
		expect(etag).toMatch(/^"[a-f0-9]+"$/);

		const head = await handle(
			"setup/install.sh",
			new Request("https://sortasly.com/scripts/setup/install.sh", {
				method: "HEAD",
			}),
		);
		expect(head.status).toBe(200);
		expect(head.headers.get("content-length")).toBe(
			String(Buffer.byteLength(scriptBody, "utf8")),
		);
		expect(await head.text()).toBe("");

		for (const header of [etag, `W/${etag}`, `"other", ${etag}`, "*"]) {
			const notModified = await handle(
				"setup/install.sh",
				get("setup/install.sh", { "if-none-match": header }),
			);
			expect(notModified.status, header).toBe(304);
			expect(await notModified.text()).toBe("");
		}
		expect(calls).toBe(1);
	});

	test("rejects oversized scripts via content-length pre-check and streaming cap", async () => {
		const handle = createScriptHandler({
			fetcher: (async (input) => {
				if (String(input).endsWith("declared.sh")) {
					return new Response("small", {
						headers: { "content-length": String(600 * 1024) },
					});
				}
				const stream = new ReadableStream<Uint8Array>({
					start(controller) {
						controller.enqueue(new Uint8Array(300 * 1024));
						controller.enqueue(new Uint8Array(300 * 1024));
						controller.close();
					},
				});
				return new Response(stream);
			}) as typeof fetch,
		});

		const declared = await handle("declared.sh", get("declared.sh"));
		expect(declared.status).toBe(502);
		expect(await declared.text()).toBe("Script too large");

		const streamed = await handle("streamed.sh", get("streamed.sh"));
		expect(streamed.status).toBe(502);
		expect(await streamed.text()).toBe("Script too large");
	});

	test("caches 404 and upstream errors briefly and bounds cache entries", async () => {
		let time = 0;
		const seen: string[] = [];
		const handle = createScriptHandler({
			now: () => time,
			maxCacheEntries: 2,
			fetcher: (async (input) => {
				const name = String(input).split("/").pop() ?? "";
				seen.push(name);
				if (name === "missing.sh") return new Response("nope", { status: 404 });
				if (name === "error.sh") return new Response("boom", { status: 500 });
				return new Response(`echo ${name}`);
			}) as typeof fetch,
		});

		expect((await handle("missing.sh", get("missing.sh"))).status).toBe(404);
		expect((await handle("missing.sh", get("missing.sh"))).status).toBe(404);
		expect(seen).toEqual(["missing.sh"]);

		expect((await handle("error.sh", get("error.sh"))).status).toBe(502);
		// Cache capacity is 2: adding a.sh evicts missing.sh (oldest).
		expect((await handle("a.sh", get("a.sh"))).status).toBe(200);
		expect((await handle("missing.sh", get("missing.sh"))).status).toBe(404);
		expect(seen).toEqual(["missing.sh", "error.sh", "a.sh", "missing.sh"]);

		// After TTL expiry, entries are refetched.
		time = 31_000;
		expect((await handle("missing.sh", get("missing.sh"))).status).toBe(404);
		expect(seen).toEqual([
			"missing.sh",
			"error.sh",
			"a.sh",
			"missing.sh",
			"missing.sh",
		]);
	});
});
