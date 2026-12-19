import {
	createContext,
	data,
	redirect,
	type LoaderFunctionArgs,
} from "react-router";
import type { Project } from "../../config";
import type { Note } from "../../src/notes";

export type { Note } from "../../src/notes";

export interface ClientAssets {
	entry: string;
	styles: string[];
}

export interface BootstrapData {
	assets: ClientAssets;
	publicAssets: Record<string, string>;
	copyrightYear: number;
	contactSiteKey: string;
}

/**
 * Resolves a local `/public/...` asset URL to its content-hashed versioned URL
 * using `publicAssets`. Strips any existing `?v=` parameter before lookup and
 * leaves external or non-`/public/` URLs untouched.
 */
export function resolvePublicAsset(
	url: string,
	publicAssets?: Record<string, string>,
): string {
	if (!url.startsWith("/public/")) return url;
	const hashIndex = url.indexOf("#");
	const hash = hashIndex >= 0 ? url.slice(hashIndex) : "";
	const withoutHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url;
	const queryIndex = withoutHash.indexOf("?");
	const pathname =
		queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
	const query = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : "";
	const versioned = publicAssets?.[pathname];
	if (!versioned) return url;
	if (!query) return `${versioned}${hash}`;
	const params = new URLSearchParams(query);
	params.delete("v");
	const rest = params.toString();
	return rest ? `${versioned}&${rest}${hash}` : `${versioned}${hash}`;
}

export interface ContentHeading {
	id: string;
	label: string;
	level: number;
}

export interface ProjectArticle extends Project {
	html: string;
	headings: ContentHeading[];
}

export interface ProjectContent {
	project: ProjectArticle;
	related: Project | null;
	previous: Project | null;
	next: Project | null;
}

export interface NoteSummary
	extends Pick<
		Note,
		"slug" | "title" | "description" | "date" | "tag" | "readTime"
	> {
	dateLabel: string;
}

export interface ContentService {
	bootstrap(signal?: AbortSignal): Promise<BootstrapData>;
	projects(signal?: AbortSignal): Promise<Project[]>;
	project(
		slug: string,
		signal?: AbortSignal,
	): Promise<ProjectContent | undefined>;
	notes(signal?: AbortSignal): Promise<NoteSummary[]>;
	note(slug: string, signal?: AbortSignal): Promise<Note | undefined>;
	contact(signal?: AbortSignal): Promise<{ siteKey: string }>;
}

export const contentContext = createContext<ContentService>();

const noteDate = new Intl.DateTimeFormat("en-AU", {
	day: "numeric",
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});

export function formatNoteDate(date: string) {
	return noteDate.format(new Date(`${date}T00:00:00Z`));
}

export function rootLoader({ url, request, context }: LoaderFunctionArgs) {
	if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
		throw redirect(`${url.pathname.replace(/\/+$/, "")}${url.search}`, 308);
	}
	return context.get(contentContext).bootstrap(request.signal);
}

export function aboutLoader({ request }: LoaderFunctionArgs) {
	request.signal.throwIfAborted();
	return { now: new Date().toISOString() };
}

export async function projectsLoader({ request, context }: LoaderFunctionArgs) {
	const projects = await context.get(contentContext).projects(request.signal);
	return {
		featured: projects.filter((project) => project.isFront),
		more: projects.filter((project) => !project.isFront),
		count: projects.length,
	};
}

export async function projectLoader({
	params,
	request,
	context,
}: LoaderFunctionArgs) {
	if (!params.slug) throw data("Project not found", { status: 404 });
	const project = await context
		.get(contentContext)
		.project(params.slug, request.signal);
	if (!project) throw data("Project not found", { status: 404 });
	return project;
}

export interface NotesIndexData {
	notes: NoteSummary[] | Promise<NoteSummary[]>;
}

export async function notesLoader({
	request,
	context,
}: LoaderFunctionArgs): Promise<NotesIndexData> {
	return { notes: await context.get(contentContext).notes(request.signal) };
}

export async function noteLoader({
	params,
	request,
	context,
}: LoaderFunctionArgs) {
	if (!params.slug) throw data("Note not found", { status: 404 });
	const service = context.get(contentContext);
	const [note, notes] = await Promise.all([
		service.note(params.slug, request.signal),
		service.notes(request.signal),
	]);
	if (!note) throw data("Note not found", { status: 404 });
	const index = notes.findIndex((entry) => entry.slug === note.slug);
	return {
		note,
		dateLabel: formatNoteDate(note.date),
		previous: index > 0 ? (notes[index - 1] ?? null) : null,
		next:
			index >= 0 && index < notes.length - 1
				? (notes[index + 1] ?? null)
				: null,
	};
}
