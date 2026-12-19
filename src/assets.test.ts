import { describe, expect, test } from "bun:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolvePublicAsset } from "../app/lib/content-context";
import { computePublicAssetHashes, getPublicAssetVersion } from "./assets";

describe("public asset content hashing", () => {
	test("hashes files under public/ with 8-char SHA-256 digests and skips img/og-concepts", async () => {
		const dir = await mkdtemp(join(tmpdir(), "portfolio-assets-"));
		try {
			await mkdir(join(dir, "img", "og-concepts"), { recursive: true });
			await mkdir(join(dir, "img", "projects"), { recursive: true });
			await writeFile(join(dir, "resume.pdf"), "pdf-bytes");
			await writeFile(join(dir, "img", "opengraph.png"), "png-bytes");
			await writeFile(join(dir, "img", "projects", "demo.svg"), "<svg/>");
			await writeFile(
				join(dir, "img", "og-concepts", "draft.svg"),
				"<svg>draft</svg>",
			);

			const hashes = await computePublicAssetHashes(dir);
			const expectedResumeHash = new Bun.CryptoHasher("sha256")
				.update("pdf-bytes")
				.digest("hex")
				.slice(0, 8);

			expect(hashes["/public/resume.pdf"]).toBe(
				`/public/resume.pdf?v=${expectedResumeHash}`,
			);
			expect(hashes["/public/img/opengraph.png"]).toMatch(
				/^\/public\/img\/opengraph\.png\?v=[0-9a-f]{8}$/,
			);
			expect(hashes["/public/img/projects/demo.svg"]).toMatch(
				/^\/public\/img\/projects\/demo\.svg\?v=[0-9a-f]{8}$/,
			);
			expect(hashes["/public/img/og-concepts/draft.svg"]).toBeUndefined();
			expect(Object.keys(hashes)).toEqual([
				"/public/img/opengraph.png",
				"/public/img/projects/demo.svg",
				"/public/resume.pdf",
			]);
			expect(getPublicAssetVersion("/public/resume.pdf", hashes)).toBe(
				expectedResumeHash,
			);
			expect(getPublicAssetVersion("/public/missing.pdf", hashes)).toBeNull();
		} finally {
			await rm(dir, { recursive: true, force: true });
		}
	});

	test("hashes real repository public/ directory without og-concepts", async () => {
		const hashes = await computePublicAssetHashes("./public");
		expect(hashes["/public/resume.pdf"]).toMatch(
			/^\/public\/resume\.pdf\?v=[0-9a-f]{8}$/,
		);
		expect(hashes["/public/img/opengraph.png"]).toMatch(
			/^\/public\/img\/opengraph\.png\?v=[0-9a-f]{8}$/,
		);
		expect(
			Object.keys(hashes).some((key) =>
				key.startsWith("/public/img/og-concepts"),
			),
		).toBe(false);
	});

	test("resolvePublicAsset strips existing ?v= and leaves external URLs untouched", () => {
		const map = {
			"/public/resume.pdf": "/public/resume.pdf?v=12345678",
			"/public/img/opengraph.png": "/public/img/opengraph.png?v=abcdef01",
		};
		expect(resolvePublicAsset("/public/resume.pdf", map)).toBe(
			"/public/resume.pdf?v=12345678",
		);
		expect(resolvePublicAsset("/public/resume.pdf?v=oldhash", map)).toBe(
			"/public/resume.pdf?v=12345678",
		);
		expect(resolvePublicAsset("/public/resume.pdf?v=old#page=2", map)).toBe(
			"/public/resume.pdf?v=12345678#page=2",
		);
		expect(resolvePublicAsset("/public/resume.pdf?download=1&v=old", map)).toBe(
			"/public/resume.pdf?v=12345678&download=1",
		);
		expect(resolvePublicAsset("/public/unknown.png", map)).toBe(
			"/public/unknown.png",
		);
		expect(resolvePublicAsset("/public/resume.pdf", undefined)).toBe(
			"/public/resume.pdf",
		);
		expect(
			resolvePublicAsset("https://example.com/public/resume.pdf?v=1", map),
		).toBe("https://example.com/public/resume.pdf?v=1");
		expect(resolvePublicAsset("/assets/entry-abc.js", map)).toBe(
			"/assets/entry-abc.js",
		);
	});
});
