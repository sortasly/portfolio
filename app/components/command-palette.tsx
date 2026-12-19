import {
	ArrowUpRight,
	BriefcaseBusiness,
	Cpu,
	FileText,
	House,
	Mail,
	Monitor,
	NotebookPen,
	Search,
	UserRound,
	Wrench,
} from "lucide-react";
import {
	type KeyboardEvent,
	type RefObject,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate, useRouteLoaderData } from "react-router";
import config from "../../config";
import {
	type NoteSummary,
	resolvePublicAsset,
	type rootLoader,
} from "../lib/content-context";
import { cn } from "../lib/utils";

type PaletteSection =
	| "Pages"
	| "Projects"
	| "Notes"
	| "Tools & Hardware"
	| "Links & Resume";

interface PaletteItem {
	id: string;
	section: PaletteSection;
	label: string;
	subtitle?: string;
	href: string;
	external?: boolean;
	keywords?: string;
	icon:
		| "home"
		| "about"
		| "tools"
		| "projects"
		| "notes"
		| "contact"
		| "hardware"
		| "tool"
		| "link"
		| "resume";
}

const SECTION_ORDER: PaletteSection[] = [
	"Pages",
	"Projects",
	"Notes",
	"Tools & Hardware",
	"Links & Resume",
];

let cachedNotes: NoteSummary[] | null = null;
let notesInFlight: Promise<NoteSummary[] | null> | null = null;

function fetchPaletteNotes(): Promise<NoteSummary[] | null> {
	if (cachedNotes !== null) return Promise.resolve(cachedNotes);
	if (!notesInFlight) {
		notesInFlight = fetch("/api/content/notes", {
			method: "GET",
			headers: { accept: "application/json" },
		})
			.then(async (response) => {
				if (!response.ok) return null;
				const data: unknown = await response.json();
				if (!Array.isArray(data)) return null;
				cachedNotes = data as NoteSummary[];
				return cachedNotes;
			})
			.catch(() => null)
			.finally(() => {
				notesInFlight = null;
			});
	}
	return notesInFlight;
}

function hardwareAnchor(title: string): string {
	return `hardware-${title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")}`;
}

function PaletteIcon({ icon }: { icon: PaletteItem["icon"] }) {
	const className = "size-4 shrink-0 text-muted-foreground";
	switch (icon) {
		case "home":
			return <House className={className} aria-hidden="true" />;
		case "about":
			return <UserRound className={className} aria-hidden="true" />;
		case "tools":
			return <Monitor className={className} aria-hidden="true" />;
		case "projects":
			return <BriefcaseBusiness className={className} aria-hidden="true" />;
		case "notes":
			return <NotebookPen className={className} aria-hidden="true" />;
		case "contact":
			return <Mail className={className} aria-hidden="true" />;
		case "hardware":
			return <Cpu className={className} aria-hidden="true" />;
		case "tool":
			return <Wrench className={className} aria-hidden="true" />;
		case "resume":
			return <FileText className={className} aria-hidden="true" />;
		case "link":
			return <ArrowUpRight className={className} aria-hidden="true" />;
	}
}

export function CommandPalette({
	open,
	onOpenChange,
	triggerRef,
}: {
	open: boolean;
	onOpenChange: (next: boolean) => void;
	triggerRef: RefObject<HTMLButtonElement | null>;
}) {
	const navigate = useNavigate();
	const rootData = useRouteLoaderData<typeof rootLoader>("root");
	const inputRef = useRef<HTMLInputElement>(null);
	const returnFocusRef = useRef<HTMLElement | null>(null);
	const [query, setQuery] = useState("");
	const [activeIndex, setActiveIndex] = useState(0);
	const [notes, setNotes] = useState<NoteSummary[]>(() => cachedNotes ?? []);
	const [notesLoading, setNotesLoading] = useState(false);
	const [mounted, setMounted] = useState(false);

	const baseId = useId();
	const listboxId = `${baseId}-listbox`;
	const optionId = useCallback((id: string) => `${baseId}-opt-${id}`, [baseId]);

	useEffect(() => {
		setMounted(true);
	}, []);

	// Fetch notes lazily the first time the palette opens.
	useEffect(() => {
		if (!open) return;
		if (cachedNotes !== null) {
			setNotes(cachedNotes);
			return;
		}
		let active = true;
		setNotesLoading(true);
		void fetchPaletteNotes().then((loaded) => {
			if (!active) return;
			if (loaded) setNotes(loaded);
			setNotesLoading(false);
		});
		return () => {
			active = false;
		};
	}, [open]);

	// Capture return focus, focus input, and lock body scroll when open.
	useEffect(() => {
		if (!open) return;
		const active = document.activeElement;
		returnFocusRef.current =
			active instanceof HTMLElement && active !== document.body
				? active
				: triggerRef.current;
		setQuery("");
		setActiveIndex(0);
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		const frame = window.requestAnimationFrame(() => {
			inputRef.current?.focus();
		});
		return () => {
			window.cancelAnimationFrame(frame);
			document.body.style.overflow = previousOverflow;
			const target = returnFocusRef.current ?? triggerRef.current;
			if (target?.isConnected) {
				target.focus({ preventScroll: true });
			}
			returnFocusRef.current = null;
		};
	}, [open, triggerRef]);

	const allItems = useMemo<PaletteItem[]>(() => {
		const pages: PaletteItem[] = [
			{
				id: "page-home",
				section: "Pages",
				label: "Home",
				subtitle: "Overview",
				href: "/",
				keywords: "start index landing",
				icon: "home",
			},
			{
				id: "page-about",
				section: "Pages",
				label: "About",
				subtitle: "Background & profile",
				href: "/about",
				keywords: "bio resume cv profile",
				icon: "about",
			},
			{
				id: "page-tools",
				section: "Pages",
				label: "Tools",
				subtitle: "Hardware, stack & software",
				href: "/tools",
				keywords: "uses setup hardware gear pc",
				icon: "tools",
			},
			{
				id: "page-projects",
				section: "Pages",
				label: "Projects",
				subtitle: "Selected work",
				href: "/projects",
				keywords: "work portfolio code",
				icon: "projects",
			},
			{
				id: "page-notes",
				section: "Pages",
				label: "Notes",
				subtitle: "Write-ups & discoveries",
				href: "/notes",
				keywords: "blog articles writing",
				icon: "notes",
			},
			{
				id: "page-contact",
				section: "Pages",
				label: "Contact",
				subtitle: "Get in touch",
				href: "/contact",
				keywords: "email message discord reach",
				icon: "contact",
			},
		];

		const projects: PaletteItem[] = config.projects.list.map((project) => ({
			id: `project-${project.slug}`,
			section: "Projects",
			label: project.title,
			subtitle: project.category,
			href: `/projects/${project.slug}`,
			keywords: `${project.description} ${project.tags.join(" ")} ${project.status ?? ""}`,
			icon: "projects",
		}));

		const noteItems: PaletteItem[] = notes.map((note) => ({
			id: `note-${note.slug}`,
			section: "Notes",
			label: note.title,
			subtitle: note.tag,
			href: `/notes/${note.slug}`,
			keywords: `${note.description} ${note.tag}`,
			icon: "notes",
		}));

		const hardwareItems: PaletteItem[] = config.uses.pc.map((group) => ({
			id: `hw-${hardwareAnchor(group.title)}`,
			section: "Tools & Hardware",
			label: group.title,
			subtitle: "Hardware",
			href: `/tools#${hardwareAnchor(group.title)}`,
			keywords: group.items
				.map((item) => `${item.label} ${item.value}`)
				.join(" "),
			icon: "hardware",
		}));

		const keyToolGroups = [
			{ id: "languages", section: "Languages", items: config.uses.languages },
			{
				id: "development",
				section: "Development",
				items: config.uses.development,
			},
			{
				id: "infrastructure",
				section: "Infrastructure",
				items: config.uses.infrastructure,
			},
			{ id: "software", section: "Software", items: config.uses.software },
		];

		const toolItems: PaletteItem[] = keyToolGroups.flatMap((group) =>
			group.items.map((tool) => ({
				id: `tool-${group.id}-${tool.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
				section: "Tools & Hardware",
				label: tool.name,
				subtitle: group.section,
				href: `/tools#${group.id}`,
				keywords: tool.description ?? "",
				icon: "tool",
			})),
		);

		const primarySocials: PaletteItem[] = config.profile.socials.links
			.filter((link) => !link.profileOnly)
			.map((link) => ({
				id: `social-${link.platform.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
				section: "Links & Resume",
				label: link.platform,
				subtitle: link.url.replace(/^https?:\/\//, ""),
				href: link.url,
				external: true,
				keywords: "social link profile",
				icon: "link",
			}));

		const resumeUrl = resolvePublicAsset(
			"/public/resume.pdf",
			rootData?.publicAssets,
		);
		const resumeItem: PaletteItem = {
			id: "resume-pdf",
			section: "Links & Resume",
			label: "Resume (PDF)",
			subtitle: "Opens in new tab",
			href: resumeUrl,
			external: true,
			keywords: "cv pdf download experience",
			icon: "resume",
		};

		return [
			...pages,
			...projects,
			...noteItems,
			...hardwareItems,
			...toolItems,
			...primarySocials,
			resumeItem,
		];
	}, [notes, rootData?.publicAssets]);

	const filteredItems = useMemo(() => {
		const trimmed = query.trim().toLowerCase();
		if (!trimmed) return allItems;
		const terms = trimmed.split(/\s+/);
		return allItems.filter((item) => {
			const haystack =
				`${item.label} ${item.subtitle ?? ""} ${item.section} ${item.keywords ?? ""}`.toLowerCase();
			return terms.every((term) => haystack.includes(term));
		});
	}, [allItems, query]);

	const grouped = useMemo(() => {
		const groups: {
			section: PaletteSection;
			items: { item: PaletteItem; flatIndex: number }[];
		}[] = [];
		let flatIndex = 0;
		for (const section of SECTION_ORDER) {
			const items = filteredItems
				.filter((item) => item.section === section)
				.map((item) => ({ item, flatIndex: flatIndex++ }));
			if (items.length > 0) {
				groups.push({ section, items });
			}
		}
		return groups;
	}, [filteredItems]);

	const clampedIndex =
		filteredItems.length > 0
			? Math.min(Math.max(activeIndex, 0), filteredItems.length - 1)
			: -1;
	const activeItem =
		clampedIndex >= 0 ? (filteredItems[clampedIndex] ?? null) : null;

	useEffect(() => {
		if (!open || !activeItem) return;
		const element = document.getElementById(optionId(activeItem.id));
		element?.scrollIntoView?.({ block: "nearest" });
	}, [open, activeItem, optionId]);

	const close = useCallback(() => {
		onOpenChange(false);
	}, [onOpenChange]);

	const selectItem = useCallback(
		(item: PaletteItem) => {
			close();
			if (item.external) {
				window.open(item.href, "_blank", "noopener,noreferrer");
				return;
			}
			void navigate(item.href);
		},
		[close, navigate],
	);

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key === "Escape") {
			event.preventDefault();
			close();
			return;
		}
		if (event.key === "ArrowDown") {
			event.preventDefault();
			if (filteredItems.length === 0) return;
			setActiveIndex((prev) => (prev + 1) % filteredItems.length);
			return;
		}
		if (event.key === "ArrowUp") {
			event.preventDefault();
			if (filteredItems.length === 0) return;
			setActiveIndex(
				(prev) => (prev - 1 + filteredItems.length) % filteredItems.length,
			);
			return;
		}
		if (event.key === "Home") {
			event.preventDefault();
			setActiveIndex(0);
			return;
		}
		if (event.key === "End") {
			event.preventDefault();
			setActiveIndex(Math.max(0, filteredItems.length - 1));
			return;
		}
		if (event.key === "Enter" && activeItem) {
			event.preventDefault();
			selectItem(activeItem);
		}
	};

	if (!mounted || !open) return null;

	return createPortal(
		<div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] pb-6">
			<button
				type="button"
				tabIndex={-1}
				aria-label="Dismiss command palette"
				onClick={close}
				className="fixed inset-0 cursor-default bg-background/70 backdrop-blur-sm"
			/>
			<div
				role="dialog"
				aria-modal="true"
				aria-label="Command palette"
				className="relative z-10 flex max-h-[min(32rem,76vh)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl shadow-black/40"
			>
				<div className="flex items-center gap-3 border-b px-4">
					<Search
						className="size-4 shrink-0 text-muted-foreground"
						aria-hidden="true"
					/>
					<input
						ref={inputRef}
						type="text"
						role="combobox"
						aria-expanded="true"
						aria-controls={listboxId}
						aria-activedescendant={
							activeItem ? optionId(activeItem.id) : undefined
						}
						aria-autocomplete="list"
						aria-label="Search site"
						placeholder="Search pages, projects, notes, tools..."
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setActiveIndex(0);
						}}
						onKeyDown={handleKeyDown}
						autoComplete="off"
						spellCheck={false}
						className="h-13 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
					/>
					<button
						type="button"
						onClick={close}
						aria-label="Close command palette"
						className="shrink-0 rounded-md border bg-muted/50 px-2 py-1 font-mono text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
					>
						Esc
					</button>
				</div>
				<div
					id={listboxId}
					role="listbox"
					aria-label="Command palette results"
					className="flex-1 overflow-y-auto overscroll-contain p-2"
				>
					{grouped.length > 0 ? (
						<div className="flex flex-col gap-3">
							{grouped.map(({ section, items }) => {
								const groupLabelId = `${baseId}-group-${section.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
								return (
									<fieldset
										key={section}
										aria-labelledby={groupLabelId}
										className="m-0 min-w-0 border-0 p-0"
									>
										<div
											id={groupLabelId}
											role="presentation"
											className="px-2.5 pb-1.5 font-mono text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
										>
											{section}
										</div>
										<div className="flex flex-col gap-0.5">
											{items.map(({ item, flatIndex }) => {
												const isActive = flatIndex === clampedIndex;
												return (
													// biome-ignore lint/a11y/useKeyWithClickEvents: Keyboard selection is handled on the combobox input per ARIA combobox pattern.
													<div
														key={item.id}
														id={optionId(item.id)}
														role="option"
														aria-selected={isActive}
														tabIndex={-1}
														onMouseMove={() => {
															if (activeIndex !== flatIndex) {
																setActiveIndex(flatIndex);
															}
														}}
														onClick={() => selectItem(item)}
														className={cn(
															"flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
															isActive
																? "bg-accent text-accent-foreground"
																: "text-foreground/90 hover:bg-accent/60",
														)}
													>
														<PaletteIcon icon={item.icon} />
														<span className="min-w-0 flex-1 truncate font-medium">
															{item.label}
														</span>
														{item.subtitle ? (
															<span className="hidden max-w-[12rem] shrink-0 truncate font-mono text-xs text-muted-foreground sm:inline">
																{item.subtitle}
															</span>
														) : null}
														{item.external ? (
															<span className="sr-only">
																{" "}
																(opens in a new tab)
															</span>
														) : null}
													</div>
												);
											})}
										</div>
									</fieldset>
								);
							})}
						</div>
					) : (
						<p className="px-4 py-10 text-center text-sm text-muted-foreground">
							No results found for &ldquo;{query.trim()}&rdquo;.
						</p>
					)}
				</div>
				<div className="flex items-center justify-between border-t bg-muted/20 px-4 py-2 font-mono text-[11px] text-muted-foreground">
					<span className="flex items-center gap-3">
						<span>↑↓ Navigate</span>
						<span>↵ Open</span>
					</span>
					<span role="status" aria-live="polite">
						{notesLoading
							? "Loading notes…"
							: `${filteredItems.length} ${filteredItems.length === 1 ? "result" : "results"}`}
					</span>
				</div>
			</div>
		</div>,
		document.body,
	);
}
