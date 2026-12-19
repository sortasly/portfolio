import { describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import defaultConfig, { type SiteConfig } from "../config";
import { validateContent } from "./validate-content";

function createTestConfig(overrides: Partial<SiteConfig> = {}): SiteConfig {
	return {
		...defaultConfig,
		site: {
			...defaultConfig.site,
			socialImage: {
				...defaultConfig.site.socialImage,
				url: "/public/img/test.png",
			},
		},
		profile: {
			...defaultConfig.profile,
			socials: {
				title: "Socials",
				links: [],
			},
		},
		uses: {
			...defaultConfig.uses,
			languages: [],
			development: [],
			infrastructure: [],
			software: [],
		},
		projects: {
			...defaultConfig.projects,
			list: [
				{
					slug: "demo-project",
					title: "Demo Project",
					description: "A test project.",
					category: "Tools",
					banner: { url: "/public/img/test.png", alt: "Demo banner" },
					isFront: true,
					tags: ["TypeScript"],
					year: "2026",
					demo: "https://example.com",
					github: "https://github.com/example/demo",
				},
			],
		},
		...overrides,
	};
}

async function withTempFixture(
	setup: (dirs: {
		rootDir: string;
		notesDir: string;
		projectsDir: string;
		publicDir: string;
	}) => Promise<void>,
	run: (dirs: {
		rootDir: string;
		notesDir: string;
		projectsDir: string;
		publicDir: string;
	}) => Promise<void>,
) {
	const base = join(tmpdir(), "opencode");
	await mkdir(base, { recursive: true });
	const rootDir = await mkdtemp(join(base, "validate-content-"));
	const notesDir = join(rootDir, "src/content/notes");
	const projectsDir = join(rootDir, "src/content/projects");
	const publicDir = join(rootDir, "public");
	await Promise.all([
		mkdir(notesDir, { recursive: true }),
		mkdir(projectsDir, { recursive: true }),
		mkdir(join(publicDir, "img"), { recursive: true }),
	]);
	await Bun.write(join(publicDir, "img/test.png"), "png");
	const dirs = { rootDir, notesDir, projectsDir, publicDir };
	try {
		await setup(dirs);
		await run(dirs);
	} finally {
		await rm(rootDir, { recursive: true, force: true });
	}
}

const validNote = (
	body: string,
	overrides: Partial<Record<string, string>> = {},
) => `---
title: "${overrides.title ?? "Valid note"}"
description: "${overrides.description ?? "A valid note description."}"
date: "${overrides.date ?? "2026-12-01"}"
tag: "${overrides.tag ?? "Engineering"}"
---

${body}
`;

describe("validateContent", () => {
	test("passes on the real repository content", async () => {
		const result = await validateContent();
		expect(result.errors).toEqual([]);
		expect(result.stats.projects).toBe(defaultConfig.projects.list.length);
	});

	test("passes on valid projects, notes, internal links, and scripts", async () => {
		await withTempFixture(
			async ({ notesDir, projectsDir }) => {
				await Bun.write(
					join(projectsDir, "demo-project.md"),
					[
						"## Overview",
						"",
						"See [notes](/notes/hello-world), [tools](/tools), and [setup](/scripts/setup.sh).",
						"Also download [banner](/public/img/test.png?v=123).",
					].join("\n"),
				);
				await Bun.write(
					join(notesDir, "hello-world.md"),
					validNote(
						"Back to [project](/projects/demo-project), [about](/about), and [contact](/contact).",
					),
				);
				await Bun.write(
					join(notesDir, "draft-note.md"),
					"---\ndraft: true\n---\n",
				);
			},
			async (dirs) => {
				const result = await validateContent({
					...dirs,
					config: createTestConfig(),
				});
				expect(result.errors).toEqual([]);
				expect(result.stats.notes).toBe(1);
				expect(result.stats.draftNotes).toBe(1);
				expect(result.stats.internalLinksChecked).toBe(7);
			},
		);
	});

	test("fails on broken front matter in a note", async () => {
		await withTempFixture(
			async ({ notesDir, projectsDir }) => {
				await Bun.write(join(projectsDir, "demo-project.md"), "## Content");
				await Bun.write(
					join(notesDir, "bad-frontmatter.md"),
					"---\ntitle: [unterminated\n---\n\nBody",
				);
			},
			async (dirs) => {
				const result = await validateContent({
					...dirs,
					config: createTestConfig(),
				});
				expect(
					result.errors.some((error) => error.includes("bad-frontmatter.md")),
				).toBe(true);
				expect(
					result.errors.some((error) =>
						error.includes("invalid YAML front matter"),
					),
				).toBe(true);
			},
		);
	});

	test("fails on missing or empty project markdown", async () => {
		await withTempFixture(
			async () => {},
			async (dirs) => {
				const result = await validateContent({
					...dirs,
					config: createTestConfig(),
				});
				expect(
					result.errors.some((error) =>
						error.includes("src/content/projects/demo-project.md"),
					),
				).toBe(true);
			},
		);
	});

	test("fails on broken internal links and missing /public/ config assets", async () => {
		await withTempFixture(
			async ({ notesDir, projectsDir }) => {
				await Bun.write(
					join(projectsDir, "demo-project.md"),
					[
						"Broken route: [nope](/does-not-exist)",
						"Missing project: [other](/projects/missing)",
						"Missing note: [draft](/notes/draft-note)",
						"Missing asset: [file](/public/img/missing.png)",
						"Traversal script: [bad](/scripts/../secret.sh)",
					].join("\n\n"),
				);
				await Bun.write(
					join(notesDir, "draft-note.md"),
					"---\ndraft: true\n---\n",
				);
			},
			async (dirs) => {
				const config = createTestConfig({
					site: {
						...defaultConfig.site,
						socialImage: {
							...defaultConfig.site.socialImage,
							url: "/public/img/does-not-exist.png",
						},
					},
				});
				const result = await validateContent({ ...dirs, config });
				expect(result.errors.length).toBeGreaterThanOrEqual(6);
				expect(result.errors.some((e) => e.includes("/does-not-exist"))).toBe(
					true,
				);
				expect(result.errors.some((e) => e.includes("/projects/missing"))).toBe(
					true,
				);
				expect(result.errors.some((e) => e.includes("/notes/draft-note"))).toBe(
					true,
				);
				expect(
					result.errors.some((e) => e.includes("/public/img/missing.png")),
				).toBe(true);
				expect(
					result.errors.some((e) => e.includes("/scripts/../secret.sh")),
				).toBe(true);
				expect(
					result.errors.some((e) =>
						e.includes("/public/img/does-not-exist.png"),
					),
				).toBe(true);
			},
		);
	});

	test("fails on invalid project URLs and duplicate slugs", async () => {
		await withTempFixture(
			async ({ projectsDir }) => {
				await Bun.write(join(projectsDir, "demo-project.md"), "## Content");
			},
			async (dirs) => {
				const config = createTestConfig({
					projects: {
						...defaultConfig.projects,
						list: [
							{
								slug: "demo-project",
								title: "Demo 1",
								description: "Desc",
								category: "Tools",
								banner: { url: "javascript:alert(1)" },
								isFront: true,
								tags: [],
								year: "2026",
								demo: "not-a-url",
								github: "ftp://example.com/repo",
							},
							{
								slug: "demo-project",
								title: "Demo 2",
								description: "Desc",
								category: "Tools",
								banner: { url: "https://example.com/banner.png" },
								isFront: false,
								tags: [],
								year: "2026",
							},
						],
					},
				});
				const result = await validateContent({ ...dirs, config });
				expect(
					result.errors.some((e) => e.includes("duplicate project slug")),
				).toBe(true);
				expect(
					result.errors.some((e) => e.includes("javascript:alert(1)")),
				).toBe(true);
				expect(result.errors.some((e) => e.includes("not-a-url"))).toBe(true);
				expect(
					result.errors.some((e) => e.includes("ftp://example.com/repo")),
				).toBe(true);
			},
		);
	});
});
