import { StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import {
	createBrowserRouter,
	matchRoutes,
	RouterContextProvider,
} from "react-router";
import { RouterProvider } from "react-router/dom";
import { browserNotesLoader, contentClient } from "./lib/content.client";
import { contentContext } from "./lib/content-context";
import { createRoutes } from "./router";

const routes = createRoutes(browserNotesLoader);
// Load the initial route before hydration so it matches the server-rendered page.
// Subsequent navigations load only their own route modules.
await Promise.allSettled(
	(matchRoutes(routes, window.location) ?? []).map(async ({ route }) => {
		if (typeof route.lazy !== "function") return;
		const module = await route.lazy();
		Object.assign(route, module, { lazy: undefined });
	}),
);

const router = createBrowserRouter(routes, {
	getContext() {
		const context = new RouterContextProvider();
		context.set(contentContext, contentClient);
		return context;
	},
});

hydrateRoot(
	document,
	<StrictMode>
		<RouterProvider router={router} />
	</StrictMode>,
);
