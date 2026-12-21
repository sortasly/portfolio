const prefetched = new Set<string>();

export const routeImporters = {
	"/about": () => import("../routes/about"),
	"/tools": () => import("../routes/tools"),
	"/projects": () => import("../routes/projects"),
	"/notes": () => import("../routes/notes"),
	"/contact": () => import("../routes/contact"),
} as const;

type PrefetchableRoute = keyof typeof routeImporters;

function isPrefetchableRoute(pathname: string): pathname is PrefetchableRoute {
	return Object.hasOwn(routeImporters, pathname);
}

/** Preloads a lazy route chunk once on hover/focus so clicks feel instant. */
export function prefetchRoute(pathname: string) {
	if (typeof window === "undefined") return;
	if (!isPrefetchableRoute(pathname) || prefetched.has(pathname)) return;
	prefetched.add(pathname);
	void routeImporters[pathname]().catch(() => {
		prefetched.delete(pathname);
	});
}
