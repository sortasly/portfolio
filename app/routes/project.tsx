import { ArrowLeft, GitBranch, Star, Tag } from "lucide-react";
import { useRef } from "react";
import { Link, useLoaderData } from "react-router";
import { ArticlePagination } from "../components/article-pagination";
import { LinkableHeading } from "../components/linkable-heading";
import { MarkdownCodeCopy } from "../components/markdown-code-copy";
import { PageHeading } from "../components/page-heading";
import { PageMeta } from "../components/page-meta";
import { ProjectBanner } from "../components/project-banner";
import { ProjectCard, ProjectLinks } from "../components/project-card";
import { ReadingProgress } from "../components/reading-rail";
import { TechnologyBadge } from "../components/technology-badge";
import { Badge } from "../components/ui/badge";
import { buttonVariants } from "../components/ui/button";
import type { projectLoader } from "../lib/content-context";
import { useLiveStatus } from "../lib/live-status.client";
import { cn } from "../lib/utils";

const countFormat = new Intl.NumberFormat("en-US");
const shortDateFormat = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
	timeZone: "UTC",
});

function formatUpdatedDate(iso: string): string | null {
	const parsed = new Date(iso);
	if (Number.isNaN(parsed.getTime())) return null;
	return shortDateFormat.format(parsed);
}

export default function Project() {
	const { project, related, previous, next } =
		useLoaderData<typeof projectLoader>();
	const articleRef = useRef<HTMLDivElement | null>(null);
	const liveStatus = useLiveStatus();
	const keyzoriLive =
		project.slug === "keyzori" ? (liveStatus?.keyzori ?? null) : null;
	const v2UpdatedLabel = keyzoriLive?.v2UpdatedAt
		? formatUpdatedDate(keyzoriLive.v2UpdatedAt)
		: null;
	const hasKeyzoriBadges = Boolean(
		keyzoriLive &&
			(keyzoriLive.stars !== null ||
				keyzoriLive.latestRelease ||
				v2UpdatedLabel),
	);
	const releaseUrl =
		keyzoriLive?.latestRelease?.url.startsWith("https://")
			? keyzoriLive.latestRelease.url
			: null;

	return (
		<div className="flex flex-col gap-10 min-[801px]:gap-12">
			<ReadingProgress />
			<PageMeta
				title={project.title}
				description={project.description}
				path={`/projects/${project.slug}`}
			/>
			<div className="flex flex-col gap-6 text-center min-[801px]:text-left">
				<Link
					to="/projects"
					viewTransition
					className={cn(
						buttonVariants({ variant: "ghost" }),
						"min-h-11 self-center transition-none min-[801px]:self-start",
					)}
				>
					<ArrowLeft aria-hidden="true" className="size-4" />
					All projects
				</Link>
				<PageHeading
					eyebrow={project.category}
					title={project.title}
					description={project.description}
				/>
				<div className="flex flex-wrap items-center justify-center gap-3 min-[801px]:justify-start">
					<span className="font-mono text-sm text-muted-foreground">
						{project.year}
					</span>
					{project.status ? (
						<Badge
							variant="secondary"
							className="h-auto min-h-5 max-w-full whitespace-normal text-center"
						>
							{project.status}
						</Badge>
					) : null}
					{project.tags.map((tag) => (
						<TechnologyBadge key={tag} name={tag} />
					))}
				</div>
				{hasKeyzoriBadges && keyzoriLive ? (
					<ul
						aria-label="Live repository status"
						className="flex flex-wrap items-center justify-center gap-2 min-[801px]:justify-start"
					>
						{keyzoriLive.stars !== null ? (
							<li>
								{project.github ? (
									<a
										href={project.github}
										target="_blank"
										rel="noopener noreferrer"
										className="inline-flex min-h-7 items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
									>
										<Star aria-hidden="true" className="size-3.5 shrink-0" />
										{countFormat.format(keyzoriLive.stars)}{" "}
										{keyzoriLive.stars === 1 ? "star" : "stars"}
										<span className="sr-only">
											{" "}
											on GitHub (opens in a new tab)
										</span>
									</a>
								) : (
									<Badge
										variant="outline"
										className="gap-1.5 font-mono font-normal"
									>
										<Star aria-hidden="true" className="size-3.5 shrink-0" />
										{countFormat.format(keyzoriLive.stars)}{" "}
										{keyzoriLive.stars === 1 ? "star" : "stars"}
									</Badge>
								)}
							</li>
						) : null}
						{keyzoriLive.latestRelease && releaseUrl ? (
							<li>
								<a
									href={releaseUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="inline-flex min-h-7 items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
								>
									<Tag aria-hidden="true" className="size-3.5 shrink-0" />
									{keyzoriLive.latestRelease.tag}
									<span className="sr-only"> release (opens in a new tab)</span>
								</a>
							</li>
						) : null}
						{v2UpdatedLabel ? (
							<li>
								{project.development ? (
									<a
										href={project.development}
										target="_blank"
										rel="noopener noreferrer"
										className="inline-flex min-h-7 items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
									>
										<GitBranch
											aria-hidden="true"
											className="size-3.5 shrink-0"
										/>
										v2 updated {v2UpdatedLabel}
										<span className="sr-only"> (opens in a new tab)</span>
									</a>
								) : (
									<Badge
										variant="outline"
										className="gap-1.5 font-mono font-normal"
									>
										<GitBranch
											aria-hidden="true"
											className="size-3.5 shrink-0"
										/>
										v2 updated {v2UpdatedLabel}
									</Badge>
								)}
							</li>
						) : null}
					</ul>
				) : null}
				<ProjectLinks project={project} />
			</div>
			<ProjectBanner project={project} priority className="rounded-xl border" />
			<article
				aria-label={`About ${project.title}`}
				className="mx-auto w-full min-w-0 max-w-[70ch]"
			>
				<div
					ref={articleRef}
					className="markdown min-w-0 [overflow-wrap:anywhere] [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_.table-scroll]:max-w-full [&_.table-scroll]:overflow-x-auto"
					// biome-ignore lint/security/noDangerouslySetInnerHtml: Project bodies are locally authored HTML processed by the server content loader.
					dangerouslySetInnerHTML={{ __html: project.html }}
				/>
				<MarkdownCodeCopy containerRef={articleRef} contentKey={project.slug} />
			</article>
			<ArticlePagination
				previous={previous}
				next={next}
				ariaLabel="Project navigation"
				basePath="/projects"
			/>
			{related ? (
				<section
					aria-labelledby="next-project"
					className="space-y-6 border-t pt-8 print:hidden"
				>
					<LinkableHeading
						anchorId="next-project"
						label="Keep exploring"
						className="text-center text-2xl font-semibold tracking-tight min-[801px]:text-left"
					>
						Keep exploring.
					</LinkableHeading>
					<div className="mx-auto max-w-2xl min-[801px]:mx-0">
						<ProjectCard project={related} headingLevel={3} />
					</div>
				</section>
			) : null}
		</div>
	);
}
