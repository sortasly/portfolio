import { join } from "node:path";
import { createHighlighter, type Highlighter } from "shiki";

const SHIKI_THEME = "github-dark-default";
const SHIKI_LANGUAGES = [
	"ts",
	"tsx",
	"js",
	"jsx",
	"json",
	"bash",
	"sh",
	"shell",
	"yaml",
	"toml",
	"sql",
	"css",
	"html",
	"markdown",
	"md",
	"dockerfile",
	"docker",
	"diff",
	"http",
	"rust",
	"go",
	"python",
	"c",
	"cpp",
	"xml",
	"ini",
] as const;

const SAFE_LANGUAGE_PATTERN = /^[a-z0-9_+#.-]+$/;
const DANGEROUS_ELEMENTS =
	"script, style, iframe, object, embed, applet, base, form, meta, link";
const SAFE_COLOR_VALUE =
	/^(?:#[0-9a-f]{3,8}|inherit|currentcolor|transparent)$/i;
const SAFE_FONT_STYLE = /^(?:normal|italic|oblique)$/i;
const SAFE_FONT_WEIGHT = /^(?:normal|bold|bolder|lighter|[1-9]00)$/i;
const SAFE_TEXT_DECORATION =
	/^(?:none|underline|line-through|overline)(?:\s+(?:underline|line-through|overline))*$/i;
const UNSAFE_CSS_PATTERN =
	/url\s*\(|expression\s*\(|@import|javascript:|\\|\/\*|\*\/|[<>{}]/i;

let highlighterPromise: Promise<Highlighter> | null = null;
let loadedLanguageSet: Set<string> | null = null;

async function getHighlighter(): Promise<Highlighter> {
	if (!highlighterPromise) {
		highlighterPromise = createHighlighter({
			themes: [SHIKI_THEME],
			langs: [...SHIKI_LANGUAGES],
		})
			.then((highlighter) => {
				loadedLanguageSet = new Set(
					highlighter.getLoadedLanguages().map((lang) => lang.toLowerCase()),
				);
				return highlighter;
			})
			.catch((error) => {
				highlighterPromise = null;
				loadedLanguageSet = null;
				throw error;
			});
	}
	return highlighterPromise;
}

function escapeHtml(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll('"', "&quot;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
}

function sanitizeStyleAttribute(style: string): string | null {
	const safeDeclarations: string[] = [];
	for (const rawDeclaration of style.split(";")) {
		const trimmed = rawDeclaration.trim();
		if (!trimmed) continue;
		const colonIndex = trimmed.indexOf(":");
		if (colonIndex === -1) continue;
		const property = trimmed.slice(0, colonIndex).trim().toLowerCase();
		const value = trimmed.slice(colonIndex + 1).trim();
		if (!value || UNSAFE_CSS_PATTERN.test(value)) continue;

		if (property === "color" && SAFE_COLOR_VALUE.test(value)) {
			safeDeclarations.push(`color:${value}`);
		} else if (
			property === "background-color" &&
			SAFE_COLOR_VALUE.test(value)
		) {
			safeDeclarations.push(`background-color:${value}`);
		} else if (property === "font-style" && SAFE_FONT_STYLE.test(value)) {
			safeDeclarations.push(`font-style:${value}`);
		} else if (property === "font-weight" && SAFE_FONT_WEIGHT.test(value)) {
			safeDeclarations.push(`font-weight:${value}`);
		} else if (
			property === "text-decoration" &&
			SAFE_TEXT_DECORATION.test(value)
		) {
			safeDeclarations.push(`text-decoration:${value}`);
		}
	}
	return safeDeclarations.length > 0 ? safeDeclarations.join(";") : null;
}

function normalizeLanguage(rawLanguage: string | undefined): {
	shikiLang: string;
	displayLang: string;
} {
	const token = rawLanguage?.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
	if (!token || !SAFE_LANGUAGE_PATTERN.test(token)) {
		return { shikiLang: "text", displayLang: "text" };
	}
	if (token === "txt" || token === "text") {
		return { shikiLang: "text", displayLang: "text" };
	}
	if (loadedLanguageSet?.has(token)) {
		return { shikiLang: token, displayLang: token };
	}
	return { shikiLang: "text", displayLang: token };
}

function stripBackgroundColor(styleValue: string): string {
	const declarations = styleValue
		.split(";")
		.map((part) => part.trim())
		.filter(
			(part) =>
				part.length > 0 && !part.toLowerCase().startsWith("background-color:"),
		);
	declarations.unshift("background-color:transparent");
	return declarations.join(";");
}

async function renderCodeBlock(
	rawCode: string,
	rawLanguage: string | undefined,
): Promise<string> {
	const code = rawCode.replace(/\r?\n$/, "");
	let highlighter: Highlighter | null = null;
	try {
		highlighter = await getHighlighter();
	} catch {
		highlighter = null;
	}

	const { shikiLang, displayLang } = normalizeLanguage(rawLanguage);
	let preHtml: string;
	if (highlighter) {
		try {
			preHtml = highlighter.codeToHtml(code, {
				lang: shikiLang,
				theme: SHIKI_THEME,
				transformers: [
					{
						pre(node) {
							const currentStyle =
								typeof node.properties.style === "string"
									? node.properties.style
									: "";
							node.properties.style = stripBackgroundColor(currentStyle);
							node.properties.tabindex = "0";
							node.properties["aria-label"] = "Code example";
						},
					},
				],
			});
		} catch {
			preHtml = `<pre class="shiki ${SHIKI_THEME}" style="background-color:transparent" tabindex="0" aria-label="Code example"><code>${escapeHtml(code)}</code></pre>`;
		}
	} else {
		preHtml = `<pre class="shiki ${SHIKI_THEME}" style="background-color:transparent" tabindex="0" aria-label="Code example"><code>${escapeHtml(code)}</code></pre>`;
	}

	return `<div class="code-block" data-code-block data-language="${escapeHtml(displayLang)}">${preHtml}</div>`;
}

function sanitizeElement(element: HTMLRewriterTypes.Element) {
	const tag = element.tagName.toLowerCase();
	const attrsToRemove: string[] = [];
	const attrsToSet: Array<[string, string]> = [];

	for (const [name, value] of element.attributes) {
		const lower = name.toLowerCase();
		if (lower.startsWith("on")) {
			attrsToRemove.push(name);
			continue;
		}
		if (lower === "style") {
			if (tag !== "pre" && tag !== "span") {
				attrsToRemove.push(name);
				continue;
			}
			const safeStyle = sanitizeStyleAttribute(value);
			if (safeStyle) {
				attrsToSet.push([name, safeStyle]);
			} else {
				attrsToRemove.push(name);
			}
		}
	}

	for (const name of attrsToRemove) {
		element.removeAttribute(name);
	}
	for (const [name, value] of attrsToSet) {
		element.setAttribute(name, value);
	}
}

export interface NoteHeading {
	id: string;
	level: number;
	text: string;
}

export interface Note {
	slug: string;
	title: string;
	description: string;
	date: string;
	tag: string;
	html: string;
	headings: NoteHeading[];
	readTime: number;
}

function isSafeUrl(value: string, image = false) {
	try {
		const url = new URL(value, "https://portfolio.local/");
		return (
			image ? ["https:", "http:"] : ["https:", "http:", "mailto:", "tel:"]
		).includes(url.protocol);
	} catch {
		return false;
	}
}

/** CommonMark + GFM, rendered to ordinary HTML on the server. */
export async function renderMarkdown(
	markdown: string,
	headingNamespace = "note",
) {
	const options = {
		tables: true,
		strikethrough: true,
		tasklists: true,
		autolinks: true,
		headings: { ids: true },
		noHtmlBlocks: true,
		noHtmlSpans: true,
	};
	const generated = Bun.markdown.html(markdown, options);
	const headings: NoteHeading[] = [];
	const codeBlocks: Array<{ code: string; language?: string }> = [];
	const anchors = new Map<string, string>();
	const usedIds = new Set<string>();
	// The shared page header already supplies the page's h1.
	const headingOffset = /<h1\b/.test(generated) ? 1 : 0;
	// The parser supplies decoded plain text, including formatted heading labels.
	Bun.markdown.render(
		markdown,
		{
			heading(text, metadata) {
				const originalId = metadata.id ?? "section";
				const base = `${headingNamespace}-${originalId}`;
				let id = base;
				let suffix = 1;
				while (usedIds.has(id)) id = `${base}-${suffix++}`;
				usedIds.add(id);
				if (!anchors.has(originalId)) anchors.set(originalId, id);
				headings.push({
					id,
					level: Math.min(6, metadata.level + headingOffset),
					text: text.replace(/\s+/g, " ").trim(),
				});
				return "";
			},
			code(text, metadata) {
				codeBlocks.push({
					code: text,
					language: metadata?.language,
				});
				return "";
			},
		},
		options,
	);
	const renderedCodeBlocks =
		codeBlocks.length > 0
			? await Promise.all(
					codeBlocks.map((block) =>
						renderCodeBlock(block.code, block.language),
					),
				)
			: [];
	let tableIndex = 0;
	let headingIndex = 0;
	let codeBlockIndex = 0;

	const transformed = await new HTMLRewriter()
		.on("h1, h2, h3, h4, h5, h6", {
			element(element) {
				const heading = headings[headingIndex++];
				if (!heading) return;
				element.tagName = `h${heading.level}`;
				element.setAttribute("id", heading.id);
				const label = heading.text || "section";
				element.setAttribute("class", "markdown-linkable-heading");
				element.setAttribute("aria-label", label);
				const attributeLabel = escapeHtml(label);
				element.prepend(
					`<a class="heading-permalink" href="#${encodeURIComponent(heading.id)}" aria-label="Copy link to ${attributeLabel}" data-heading-permalink></a>`,
					{ html: true },
				);
			},
		})
		.on("table", {
			element(element) {
				element.before(
					`<div class="table-scroll" role="region" aria-label="Table ${++tableIndex}" tabindex="0">`,
					{ html: true },
				);
				element.after("</div>", { html: true });
			},
		})
		.on("pre", {
			element(element) {
				const rendered = renderedCodeBlocks[codeBlockIndex++];
				if (rendered) {
					element.replace(rendered, { html: true });
					return;
				}
				element.setAttribute("tabindex", "0");
				element.setAttribute("aria-label", "Code example");
			},
		})
		.on("img", {
			element(element) {
				if (!isSafeUrl(element.getAttribute("src") ?? "", true)) {
					element.replace(element.getAttribute("alt") ?? "");
					return;
				}
				element.setAttribute("loading", "lazy");
				element.setAttribute("decoding", "async");
			},
		})
		.on("a", {
			element(element) {
				const href = element.getAttribute("href") ?? "";
				if (!isSafeUrl(href)) {
					element.removeAttribute("href");
					return;
				}
				if (href.startsWith("#")) {
					let fragment = href.slice(1);
					try {
						fragment = decodeURIComponent(fragment);
					} catch {
						// Keep a literal fragment if it wasn't URI-encoded.
					}
					const id = anchors.get(fragment);
					if (id) element.setAttribute("href", `#${encodeURIComponent(id)}`);
				}
			},
		})
		.transform(new Response(generated))
		.text();

	const html = await sanitizeHtml(transformed);

	return { html, headings };
}

/** Sanitize rendered HTML while preserving safe Shiki inline color styles. */
export async function sanitizeHtml(input: string): Promise<string> {
	return new HTMLRewriter()
		.on(DANGEROUS_ELEMENTS, {
			element(element) {
				element.remove();
			},
		})
		.on("*", {
			element(element) {
				sanitizeElement(element);
			},
		})
		.on("a[href]", {
			element(element) {
				if (!isSafeUrl(element.getAttribute("href") ?? "")) {
					element.removeAttribute("href");
				}
			},
		})
		.on("img[src]", {
			element(element) {
				if (!isSafeUrl(element.getAttribute("src") ?? "", true)) {
					element.replace(element.getAttribute("alt") ?? "");
				}
			},
		})
		.transform(new Response(input))
		.text();
}

export async function parseNote(
	source: string,
	slug: string,
): Promise<Note | null> {
	const fail = (message: string): never => {
		throw new Error(`Note "${slug}.md": ${message}`);
	};
	if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
		fail("use a lowercase, hyphen-separated filename");
	}
	const match = source.match(
		/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/,
	);
	if (!match) return fail("add YAML front matter between --- lines");
	let metadata: unknown;
	try {
		metadata = Bun.YAML.parse(match[1] ?? "");
	} catch (error) {
		const reason =
			error instanceof Error && error.message ? error.message : "syntax error";
		fail(`invalid YAML front matter (${reason})`);
	}
	if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
		fail("front matter must be a YAML mapping");
	}
	const fields = metadata as Record<string, unknown>;
	if (fields.draft !== undefined && typeof fields.draft !== "boolean") {
		fail("draft must be true or false");
	}
	if (fields.draft === true) return null;
	const required = (key: string) => {
		const value = fields[key];
		if (typeof value !== "string" || !value.trim()) {
			return fail(`"${key}" must be a non-empty string`);
		}
		return value.trim();
	};
	const title = required("title");
	const description = required("description");
	const date = required("date");
	const parsedDate = new Date(`${date}T00:00:00Z`);
	if (
		!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
		!Number.isFinite(parsedDate.getTime()) ||
		parsedDate.toISOString().slice(0, 10) !== date
	) {
		fail('"date" must be a valid YYYY-MM-DD date');
	}
	const tag = fields.tag === undefined ? "Notes" : required("tag");
	const body = (match[2] ?? "").trim();
	if (!body) fail("add some Markdown content after the front matter");
	const rendered = await renderMarkdown(body);
	const text = rendered.html.replace(/<[^>]*>/g, " ").trim();
	return {
		slug,
		title,
		description,
		date,
		tag,
		...rendered,
		readTime: Math.max(1, Math.ceil(text.split(/\s+/).length / 200)),
	};
}

export async function loadNotes(directory = "./src/content/notes") {
	const notes: Note[] = [];
	for await (const filename of new Bun.Glob("*.md").scan({
		cwd: directory,
		onlyFiles: true,
	})) {
		const note = await parseNote(
			await Bun.file(join(directory, filename)).text(),
			filename.slice(0, -3),
		);
		if (note) notes.push(note);
	}
	return notes.sort(
		(a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug),
	);
}
