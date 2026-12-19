import { stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import defaultConfig, { type SiteConfig } from "../config";
import { parseNote, renderMarkdown } from "../src/notes";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SCRIPT_NAME_PATTERN =
	/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)?(?:\.[a-zA-Z0-9]+)?$/;
const STATIC_ROUTES = new Set([
	"/",
	"/about",
	"/tools",
	"/projects",
	"/notes",
	"/contact",
]);

export interface ValidateContentOptions {
	rootDir?: string;
	config?: SiteConfig;
	notesDir?: string;
	projectsDir?: string;
	publicDir?: string;
}

export interface ValidationResult {
	errors: string[];
	warnings: string[];
	stats: {
		projects: number;
		notes: number;
		draftNotes: number;
		internalLinksChecked: number;
		publicAssetsChecked: number;
	};
}

function isValidHttpUrl(value: string): boolean {
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:";
	} catch {
		return false;
	}
}

function extractPublicRelativePath(rawUrl: string): string | null {
	if (!rawUrl.startsWith("/public/")) return null;
	try {
		const parsed = new URL(rawUrl, "https://portfolio.local");
		return decodeURIComponent(parsed.pathname.slice("/public/".length));
	} catch {
		return "";
	}
}

async function publicFileExists(
	publicRoot: string,
	rawUrl: string,
): Promise<{ exists: boolean; reason?: string }> {
	const relPath = extractPublicRelativePath(rawUrl);
	if (relPath === null) return { exists: false, reason: "not a /public/ path" };
	if (!relPath || relPath.includes("\0") || relPath.includes("\\")) {
		return { exists: false, reason: "invalid /public/ path" };
	}
	const fullPath = resolve(publicRoot, relPath);
	const inside = relative(publicRoot, fullPath);
	if (
		inside === ".." ||
		inside.startsWith("../") ||
		inside.startsWith("..\\") ||
		isAbsolute(inside)
	) {
		return { exists: false, reason: "path traversal outside public/" };
	}
	try {
		const fileStat = await stat(fullPath);
		if (!fileStat.isFile()) {
			return { exists: false, reason: "target is not a file" };
		}
		return { exists: true };
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code;
		if (code === "ENOENT" || code === "ENOTDIR") {
			return { exists: false, reason: "file not found" };
		}
		throw error;
	}
}

async function directoryExists(directory: string): Promise<boolean> {
	try {
		const info = await stat(directory);
		return info.isDirectory();
	} catch {
		return false;
	}
}

async function collectMarkdownLinksAndImages(html: string) {
	const links: string[] = [];
	const images: string[] = [];
	await new HTMLRewriter()
		.on("a[href]", {
			element(element) {
				const href = element.getAttribute("href");
				if (href) links.push(href);
			},
		})
		.on("img[src]", {
			element(element) {
				const src = element.getAttribute("src");
				if (src) images.push(src);
			},
		})
		.transform(new Response(html))
		.text();
	return { links, images };
}

export async function validateContent(
	options: ValidateContentOptions = {},
): Promise<ValidationResult> {
	const rootDir = resolve(options.rootDir ?? process.cwd());
	const siteConfig = options.config ?? defaultConfig;
	const notesDir = resolve(
		options.notesDir ?? join(rootDir, "src/content/notes"),
	);
	const projectsDir = resolve(
		options.projectsDir ?? join(rootDir, "src/content/projects"),
	);
	const publicDir = resolve(options.publicDir ?? join(rootDir, "public"));

	const errors: string[] = [];
	const warnings: string[] = [];
	const stats = {
		projects: 0,
		notes: 0,
		draftNotes: 0,
		internalLinksChecked: 0,
		publicAssetsChecked: 0,
	};

	const renderedSources: Array<{ label: string; html: string }> = [];
	const projectSlugs = new Set<string>();
	const seenProjectSlugs = new Set<string>();

	const checkPublicAsset = async (url: string, label: string) => {
		stats.publicAssetsChecked++;
		const check = await publicFileExists(publicDir, url);
		if (!check.exists) {
			errors.push(`${label}: missing local asset "${url}" (${check.reason})`);
		}
	};

	const checkConfigUrl = async (
		url: string | undefined,
		label: string,
		allowLocalPublic: boolean,
	) => {
		if (url === undefined) return;
		const trimmed = url.trim();
		if (!trimmed) {
			errors.push(`${label}: URL must not be empty`);
			return;
		}
		if (allowLocalPublic && trimmed.startsWith("/public/")) {
			await checkPublicAsset(trimmed, label);
			return;
		}
		if (!isValidHttpUrl(trimmed)) {
			errors.push(`${label}: invalid URL "${url}"`);
		}
	};

	// Validate config.ts local /public/ references and site/social metadata URLs.
	const configPublicCandidates: Array<{ label: string; url: string }> = [
		{ label: "config.site.favicon.url", url: siteConfig.site.favicon.url },
		{
			label: "config.site.socialImage.url",
			url: siteConfig.site.socialImage.url,
		},
		{ label: "config.profile.avatar.url", url: siteConfig.profile.avatar.url },
	];
	for (const social of siteConfig.profile.socials.links) {
		if (social.icon.url.trim()) {
			configPublicCandidates.push({
				label: `config.profile.socials["${social.platform}"].icon.url`,
				url: social.icon.url,
			});
		}
	}
	for (const group of [
		"languages",
		"development",
		"infrastructure",
		"software",
	] as const) {
		for (const tool of siteConfig.uses[group]) {
			if (tool.icon.url.trim()) {
				configPublicCandidates.push({
					label: `config.uses.${group}["${tool.name}"].icon.url`,
					url: tool.icon.url,
				});
			}
		}
	}
	for (const candidate of configPublicCandidates) {
		if (candidate.url.trim().startsWith("/public/")) {
			await checkPublicAsset(candidate.url.trim(), candidate.label);
		}
	}

	// Validate projects from config.projects.list and their markdown files.
	for (const project of siteConfig.projects.list) {
		stats.projects++;
		const label = `project "${project.slug}"`;
		const trimmedSlug = project.slug.trim();
		if (!trimmedSlug || !SLUG_PATTERN.test(trimmedSlug)) {
			errors.push(
				`${label}: invalid slug (must be lowercase hyphen-separated)`,
			);
		}
		const normalizedSlug = trimmedSlug.toLowerCase();
		if (seenProjectSlugs.has(normalizedSlug)) {
			errors.push(`${label}: duplicate project slug`);
		} else {
			seenProjectSlugs.add(normalizedSlug);
			projectSlugs.add(trimmedSlug);
		}

		await checkConfigUrl(project.demo, `${label} (demo)`, false);
		await checkConfigUrl(project.github, `${label} (github)`, false);
		await checkConfigUrl(project.development, `${label} (development)`, false);

		const bannerUrl = project.banner.url.trim();
		if (!bannerUrl) {
			errors.push(`${label} (banner.url): URL must not be empty`);
		} else {
			await checkConfigUrl(bannerUrl, `${label} (banner.url)`, true);
		}

		if (!trimmedSlug || !SLUG_PATTERN.test(trimmedSlug)) continue;
		const markdownPath = join(projectsDir, `${trimmedSlug}.md`);
		const markdownFile = Bun.file(markdownPath);
		if (!(await markdownFile.exists())) {
			errors.push(
				`${label}: missing markdown file src/content/projects/${trimmedSlug}.md`,
			);
			continue;
		}
		const markdownBody = (await markdownFile.text()).trim();
		if (!markdownBody) {
			errors.push(
				`${label}: markdown file src/content/projects/${trimmedSlug}.md is empty`,
			);
			continue;
		}
		try {
			const rendered = await renderMarkdown(markdownBody, "project");
			renderedSources.push({ label, html: rendered.html });
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			errors.push(`${label}: failed to render markdown (${message})`);
		}
	}

	// Validate notes in src/content/notes/*.md.
	const noteSlugs = new Set<string>();
	const seenNoteSlugs = new Set<string>();
	if (!(await directoryExists(notesDir))) {
		errors.push(`notes directory not found: ${notesDir}`);
	} else {
		const filenames: string[] = [];
		for await (const filename of new Bun.Glob("*.md").scan({
			cwd: notesDir,
			onlyFiles: true,
		})) {
			filenames.push(filename);
		}
		filenames.sort();
		for (const filename of filenames) {
			const slug = filename.slice(0, -3);
			const normalizedSlug = slug.toLowerCase();
			if (seenNoteSlugs.has(normalizedSlug)) {
				errors.push(`note "${filename}": duplicate note slug "${slug}"`);
				continue;
			}
			seenNoteSlugs.add(normalizedSlug);

			const content = await Bun.file(join(notesDir, filename)).text();
			try {
				const note = await parseNote(content, slug);
				if (note === null) {
					stats.draftNotes++;
					continue;
				}
				stats.notes++;
				noteSlugs.add(note.slug);
				renderedSources.push({ label: `note "${filename}"`, html: note.html });
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				errors.push(message);
			}
		}
	}

	// Validate internal links and local /public/ images across rendered markdown.
	for (const source of renderedSources) {
		const { links, images } = await collectMarkdownLinksAndImages(source.html);
		for (const src of images) {
			if (src.startsWith("/public/")) {
				await checkPublicAsset(src, `${source.label} image`);
			}
		}
		for (const href of links) {
			if (!href.startsWith("/") || href.startsWith("//")) continue;
			stats.internalLinksChecked++;
			let pathname: string;
			try {
				pathname = decodeURIComponent(
					new URL(href, "https://portfolio.local").pathname,
				);
			} catch {
				errors.push(`${source.label}: malformed internal link "${href}"`);
				continue;
			}

			if (STATIC_ROUTES.has(pathname)) continue;
			if (pathname.startsWith("/projects/")) {
				const slug = pathname.slice("/projects/".length);
				if (slug && projectSlugs.has(slug)) continue;
				errors.push(
					`${source.label}: broken internal link "${href}" (unknown project "${slug}")`,
				);
				continue;
			}
			if (pathname.startsWith("/notes/")) {
				const slug = pathname.slice("/notes/".length);
				if (slug && noteSlugs.has(slug)) continue;
				errors.push(
					`${source.label}: broken internal link "${href}" (unknown note "${slug}")`,
				);
				continue;
			}
			if (pathname.startsWith("/public/")) {
				const check = await publicFileExists(publicDir, href);
				if (check.exists) continue;
				errors.push(
					`${source.label}: broken internal link "${href}" (${check.reason})`,
				);
				continue;
			}
			if (pathname.startsWith("/scripts/")) {
				const scriptName = pathname.slice("/scripts/".length);
				if (SCRIPT_NAME_PATTERN.test(scriptName)) continue;
				errors.push(`${source.label}: invalid script link "${href}"`);
				continue;
			}

			errors.push(`${source.label}: broken internal link "${href}"`);
		}
	}

	return { errors, warnings, stats };
}

if (import.meta.main) {
	const result = await validateContent();
	for (const warning of result.warnings) {
		console.warn(`warning: ${warning}`);
	}
	if (result.errors.length > 0) {
		for (const error of result.errors) {
			console.error(`error: ${error}`);
		}
		console.error(
			`\nContent validation failed with ${result.errors.length} error(s).`,
		);
		process.exitCode = 1;
	} else {
		console.info(
			`Content valid: ${result.stats.projects} project(s), ${result.stats.notes} note(s)` +
				(result.stats.draftNotes > 0
					? ` (${result.stats.draftNotes} draft)`
					: "") +
				`, ${result.stats.publicAssetsChecked} public asset(s), ${result.stats.internalLinksChecked} internal link(s).`,
		);
	}
}
