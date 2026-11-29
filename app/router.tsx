import { data, redirect, type RouteObject } from "react-router";
import {
	aboutLoader,
	noteLoader,
	notesLoader,
	projectLoader,
	projectsLoader,
	rootLoader,
} from "./lib/content-context";
import Root, { ErrorBoundary } from "./root";
import Home from "./routes/home";
import NotFound from "./routes/not-found";

export function createRoutes(
	notesIndexLoader: NonNullable<RouteObject["loader"]> = notesLoader,
): RouteObject[] {
	return [
		{
			id: "root",
			path: "/",
			Component: Root,
			ErrorBoundary,
			loader: rootLoader,
			shouldRevalidate: () => false,
			children: [
				{ id: "home", index: true, Component: Home },
				{
					id: "about",
					path: "about",
					lazy: async () => ({
						Component: (await import("./routes/about")).default,
					}),
					loader: aboutLoader,
				},
				{
					id: "tools",
					path: "tools",
					lazy: async () => ({
						Component: (await import("./routes/tools")).default,
					}),
				},
				{
					id: "uses-redirect",
					path: "uses",
					loader: ({ request }) =>
						redirect(`/tools${new URL(request.url).search}`, 308),
				},
				{
					id: "projects",
					path: "projects",
					lazy: async () => ({
						Component: (await import("./routes/projects")).default,
					}),
					loader: projectsLoader,
				},
				{
					id: "project",
					path: "projects/:slug",
					lazy: async () => ({
						Component: (await import("./routes/project")).default,
					}),
					loader: projectLoader,
				},
				{
					id: "notes",
					path: "notes",
					lazy: async () => ({
						Component: (await import("./routes/notes")).default,
					}),
					loader: notesIndexLoader,
				},
				{
					id: "note",
					path: "notes/:slug",
					lazy: async () => ({
						Component: (await import("./routes/note")).default,
					}),
					loader: noteLoader,
				},
				{
					id: "contact",
					path: "contact",
					lazy: async () => ({
						Component: (await import("./routes/contact")).default,
					}),
				},
				{
					id: "not-found",
					path: "*",
					Component: NotFound,
					loader: () => {
						throw data("Page not found", { status: 404 });
					},
				},
			],
		},
	];
}

export const routes = createRoutes();
