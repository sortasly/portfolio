import {
	BriefcaseBusiness,
	House,
	Mail,
	Monitor,
	NotebookPen,
	Search,
	UserRound,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
	NavLink,
	useLocation,
	useNavigate,
	useNavigation,
	useRouteLoaderData,
} from "react-router";
import config from "../../config";
import type { rootLoader } from "../lib/content-context";
import { prefetchRoute } from "../lib/route-prefetch";
import { cn } from "../lib/utils";
import { CommandPalette } from "./command-palette";
import { NavigationProgress } from "./navigation-progress";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "./ui/tooltip";

const navigation = [
	{ to: "/", label: "Home", icon: House },
	{ to: "/about", label: "About", icon: UserRound },
	{ to: "/tools", label: "Tools", icon: Monitor },
	{ to: "/projects", label: "Projects", icon: BriefcaseBusiness },
	{ to: "/notes", label: "Notes", icon: NotebookPen },
	{ to: "/contact", label: "Contact", icon: Mail },
];
const legacy: Record<string, string> = {
	"#about": "/about",
	"#work": "/projects",
	"#contact": "/contact",
	"#community": "/contact",
};

type PageMotion = "in" | "out" | "plain";
type RouteMotion = { pathname: string; mode: PageMotion };

function routeOrder(pathname: string) {
	const segment = pathname.split("/")[1] ?? "";
	const topLevelPath = `/${segment}`;
	const index = navigation.findIndex(({ to }) => to === topLevelPath);
	const isDetail =
		pathname.replace(/\/$/, "") !== topLevelPath.replace(/\/$/, "");
	return (index < 0 ? navigation.length : index) * 2 + (isDetail ? 1 : 0);
}

function isNoteArticle(pathname: string) {
	return /^\/notes\/[^/]+\/?$/.test(pathname);
}

function motionBetween(from: string, to: string): PageMotion {
	if (isNoteArticle(from) || isNoteArticle(to)) return "plain";
	const difference = routeOrder(to) - routeOrder(from);
	return difference > 0 || (difference === 0 && to > from) ? "in" : "out";
}

export function SiteShell({
	children,
	activeNavigation = true,
}: {
	children: ReactNode;
	activeNavigation?: boolean;
}) {
	const location = useLocation();
	const navigate = useNavigate();
	const pending = useNavigation();
	const isNavigating = pending.state !== "idle";
	const [showPendingState, setShowPendingState] = useState(false);

	useEffect(() => {
		if (!isNavigating) {
			setShowPendingState(false);
			return;
		}
		const timer = window.setTimeout(() => setShowPendingState(true), 150);
		return () => window.clearTimeout(timer);
	}, [isNavigating]);
	const [routeMotion, setRouteMotion] = useState<RouteMotion>({
		pathname: location.pathname,
		mode: "plain",
	});
	// Keep direction attached to the committed pathname for the entire snapshot.
	// Router transition flags can change while the browser is still animating.
	if (routeMotion.pathname !== location.pathname) {
		setRouteMotion({
			pathname: location.pathname,
			mode: motionBetween(routeMotion.pathname, location.pathname),
		});
	}
	const previousPath = useRef(location.pathname);
	const searchButtonRef = useRef<HTMLButtonElement>(null);
	const [paletteOpen, setPaletteOpen] = useState(false);
	const [shortcutHint, setShortcutHint] = useState("Ctrl K");
	const [copiedLink, setCopiedLink] = useState<HTMLAnchorElement | null>(null);

	useEffect(() => {
		const isApple = /Mac|iPhone|iPad|iPod/i.test(
			navigator.platform || navigator.userAgent,
		);
		if (isApple) setShortcutHint("⌘K");
	}, []);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (
				event.repeat ||
				event.altKey ||
				event.shiftKey ||
				!(event.metaKey || event.ctrlKey) ||
				event.key.toLowerCase() !== "k"
			) {
				return;
			}
			event.preventDefault();
			setPaletteOpen((prev) => !prev);
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, []);
	useEffect(() => {
		if (!copiedLink) return;
		copiedLink.dataset.copied = "";
		const timeout = window.setTimeout(() => setCopiedLink(null), 1800);
		return () => {
			window.clearTimeout(timeout);
			delete copiedLink.dataset.copied;
		};
	}, [copiedLink]);
	const copyrightYear =
		useRouteLoaderData<typeof rootLoader>("root")?.copyrightYear;

	useEffect(() => {
		const destination =
			location.pathname === "/" ? legacy[location.hash] : undefined;
		if (destination) void navigate(destination, { replace: true });
	}, [location.pathname, location.hash, navigate]);

	useEffect(() => {
		if (previousPath.current === location.pathname) return;
		previousPath.current = location.pathname;
		document.getElementById("main")?.focus({ preventScroll: true });
	}, [location.pathname]);

	return (
		<TooltipProvider delay={250}>
			<NavigationProgress active={isNavigating} />
			<div className="relative isolate flex min-h-svh flex-col">
				<div
					aria-hidden="true"
					className="site-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,rgb(255_255_255/0.045),transparent_60%)]"
				/>
				<a
					href="#main"
					className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg bg-foreground px-4 py-3 text-sm text-background focus:translate-y-0"
				>
					Skip to content
				</a>
				<header className="sticky top-0 z-40 flex justify-center px-2 py-3 min-[380px]:px-3 min-[801px]:py-6">
					<div className="flex max-w-full items-center rounded-2xl border bg-background/85 p-1 shadow-lg shadow-black/15 backdrop-blur-xl">
						<nav aria-label="Main navigation" className="min-w-0">
							<ul className="flex items-center gap-0 min-[801px]:gap-1">
								{navigation.map(({ to, label, icon: Icon }) => (
									<li key={to}>
										<Tooltip>
											<TooltipTrigger
												render={
													<NavLink
														to={to}
														end={to === "/"}
														viewTransition={location.pathname !== to}
														aria-label={label}
														aria-current={activeNavigation ? "page" : false}
														data-pending={
															isNavigating && pending.location?.pathname === to
																? ""
																: undefined
														}
														onPointerEnter={() => prefetchRoute(to)}
														onFocus={() => prefetchRoute(to)}
														className="flex size-10 items-center justify-center gap-2 rounded-xl border border-transparent text-sm font-medium text-muted-foreground transition-[background-color,border-color,box-shadow] duration-150 hover:border-border hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-[current=page]:border-border aria-[current=page]:bg-accent aria-[current=page]:text-foreground data-[pending]:animate-pulse data-[pending]:border-border/70 data-[pending]:bg-accent/50 data-[pending]:text-foreground motion-reduce:transition-none motion-reduce:data-[pending]:animate-none min-[380px]:size-11 min-[801px]:w-auto min-[801px]:px-3"
													/>
												}
											>
												<Icon className="size-[18px]" aria-hidden="true" />
												<span
													className={
														to === "/"
															? "sr-only"
															: "sr-only min-[801px]:not-sr-only"
													}
												>
													{label}
												</span>
											</TooltipTrigger>
											<TooltipContent
												className="min-[801px]:hidden"
												side="bottom"
											>
												{label}
											</TooltipContent>
										</Tooltip>
									</li>
								))}
							</ul>
						</nav>
						<div
							aria-hidden="true"
							className="mx-0.5 h-5 w-px shrink-0 bg-border min-[801px]:mx-1 print:hidden"
						/>
						<Tooltip>
							<TooltipTrigger
								render={
									<button
										ref={searchButtonRef}
										type="button"
										aria-label="Search site"
										aria-haspopup="dialog"
										aria-expanded={paletteOpen}
										onClick={() => setPaletteOpen(true)}
										className="flex size-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-transparent text-sm font-medium text-muted-foreground transition-[background-color,border-color,box-shadow] duration-150 hover:border-border hover:bg-accent/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none min-[380px]:size-11 min-[801px]:w-auto min-[801px]:px-2.5 print:hidden"
									/>
								}
							>
								<Search
									className="size-[18px] min-[801px]:size-4"
									aria-hidden="true"
								/>
								<kbd className="hidden rounded-md border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground min-[801px]:inline-flex">
									{shortcutHint}
								</kbd>
							</TooltipTrigger>
							<TooltipContent side="bottom" className="min-[801px]:hidden">
								Search
							</TooltipContent>
						</Tooltip>
					</div>
				</header>
				<CommandPalette
					open={paletteOpen}
					onOpenChange={setPaletteOpen}
					triggerRef={searchButtonRef}
				/>
				{/* biome-ignore lint/a11y/useKeyWithClickEvents: Delegated native anchor clicks include keyboard activation. */}
				<main
					id="main"
					data-page-motion={routeMotion.mode}
					data-note-article={isNoteArticle(location.pathname) || undefined}
					tabIndex={-1}
					aria-busy={pending.state !== "idle"}
					onClick={(event) => {
						if (
							event.defaultPrevented ||
							event.button !== 0 ||
							event.metaKey ||
							event.ctrlKey ||
							event.shiftKey ||
							event.altKey ||
							!(event.target instanceof Element)
						)
							return;
						const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
						if (
							!anchor ||
							anchor.hasAttribute("download") ||
							(anchor.target && anchor.target !== "_self")
						)
							return;
						let target: URL;
						try {
							target = new URL(anchor.href);
						} catch {
							return;
						}
						if (
							target.origin !== window.location.origin ||
							target.pathname !== location.pathname ||
							target.search !== location.search ||
							!target.hash
						)
							return;
						if (anchor.hasAttribute("data-heading-permalink")) {
							void navigator.clipboard?.writeText(target.href).then(
								() => {
									if (anchor.isConnected) setCopiedLink(anchor);
								},
								() => setCopiedLink(null),
							);
						}
						// Server-rendered Markdown links use the same scroll owner as JSX links.
						event.preventDefault();
						void navigate({
							pathname: target.pathname,
							search: target.search,
							hash: target.hash,
						});
					}}
					className={cn(
						"mx-auto w-full max-w-portfolio flex-1 px-6 pt-4 pb-8 outline-none transition-opacity duration-150 motion-reduce:transition-none sm:px-8 min-[801px]:px-10",
						showPendingState && "opacity-75",
					)}
				>
					{children}
					<span role="status" className="sr-only">
						{copiedLink ? "Link copied" : ""}
					</span>
				</main>
				<footer className="mx-auto mt-12 w-[calc(100%_-_3rem)] max-w-[calc(var(--container-portfolio)_-_4rem)] border-t pt-8 pb-[calc(3rem_+_env(safe-area-inset-bottom))] text-center sm:w-[calc(100%_-_4rem)] min-[801px]:w-[calc(100%_-_5rem)] min-[801px]:max-w-[calc(var(--container-portfolio)_-_5rem)] min-[801px]:pb-16">
					<p className="text-sm text-muted-foreground">
						{copyrightYear ? `© ${copyrightYear} ` : "© "}
						{config.footer.copyrightName}
						<span className="mt-1 block min-[801px]:mt-0 min-[801px]:inline">
							{" "}
							/ Built with a little curiosity.
						</span>
					</p>
				</footer>
			</div>
		</TooltipProvider>
	);
}
