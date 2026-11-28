import type { LoaderFunctionArgs } from "react-router";
import config from "../../config";
import type {
	BootstrapData,
	ContentService,
	Note,
	NoteSummary,
	NotesIndexData,
	ProjectContent,
} from "./content-context";

function fetchContent(path: string, signal?: AbortSignal) {
	return fetch(path, {
		method: "GET",
		headers: { accept: "application/json" },
		signal,
	});
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
	const response = await fetchContent(path, signal);
	if (!response.ok) throw response;
	return response.json();
}

async function getDetail<T>(
	path: string,
	signal?: AbortSignal,
): Promise<T | undefined> {
	const response = await fetchContent(path, signal);
	if (response.status === 404) return undefined;
	if (!response.ok) throw response;
	return response.json();
}

export const contentClient: ContentService = {
	bootstrap: (signal) => get<BootstrapData>("/api/content/bootstrap", signal),
	async projects(signal) {
		signal?.throwIfAborted();
		return config.projects.list;
	},
	project: (slug, signal) =>
		getDetail<ProjectContent>(
			`/api/content/projects/${encodeURIComponent(slug)}`,
			signal,
		),
	notes: (signal) => get<NoteSummary[]>("/api/content/notes", signal),
	note: (slug, signal) =>
		getDetail<Note>(`/api/content/notes/${encodeURIComponent(slug)}`, signal),
	contact: (signal) => get<{ siteKey: string }>("/api/content/contact", signal),
};

export function browserNotesLoader({
	request,
}: LoaderFunctionArgs): NotesIndexData {
	const notes = contentClient.notes(request.signal);
	// React may never mount the boundary if navigation is abandoned.
	void notes.catch(() => {});
	return { notes };
}
