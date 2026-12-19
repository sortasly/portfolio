import { ArrowRight, ArrowUpRight, Star, Tag } from "lucide-react";
import { Link } from "react-router";
import type { Project } from "../../config";
import { useLiveStatus } from "../lib/live-status.client";
import { cn } from "../lib/utils";
import { LinkableHeading } from "./linkable-heading";
import { ProjectBanner } from "./project-banner";
import { TechnologyBadge } from "./technology-badge";
import { Badge } from "./ui/badge";
import { buttonVariants } from "./ui/button";
import { Card, CardContent } from "./ui/card";

export function ProjectLinks({
	project,
	className,
	compact = false,
}: {
	project: Project;
	className?: string;
	compact?: boolean;
}) {
	const links = [
		{ url: project.github, label: "Source code" },
		{ url: project.demo, label: "Visit project" },
		{ url: project.development, label: "Development" },
	].filter((link) => link.url);

	if (!links.length) return null;

	return (
		<div
			className={cn(
				"flex flex-wrap justify-center gap-2 min-[801px]:justify-start",
				className,
			)}
		>
			{links.map((link) => (
				<a
					key={link.label}
					href={link.url}
					target="_blank"
					rel="noopener noreferrer"
					className={cn(
						buttonVariants({
							variant: "outline",
							size: compact ? "sm" : "default",
						}),
						"h-auto min-h-11 max-w-full whitespace-normal text-center transition-none",
					)}
				>
					{link.label}
					<ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
					<span className="sr-only"> (opens in a new tab)</span>
				</a>
			))}
		</div>
	);
}

function KeyzoriLiveSignal() {
	const live = useLiveStatus()?.keyzori;
	if (!live || (live.stars === null && !live.latestRelease)) return null;
	return (
		<>
			{live.stars !== null ? (
				<Badge
					variant="outline"
					className="h-auto min-h-5 gap-1 font-mono text-[11px] font-normal tabular-nums"
					aria-label={`${live.stars} GitHub stars`}
				>
					<Star className="size-3" aria-hidden="true" />
					{live.stars}
				</Badge>
			) : null}
			{live.latestRelease ? (
				<Badge
					variant="outline"
					className="h-auto min-h-5 gap-1 font-mono text-[11px] font-normal"
					aria-label={`Latest release ${live.latestRelease.tag}`}
				>
					<Tag className="size-3" aria-hidden="true" />
					{live.latestRelease.tag}
				</Badge>
			) : null}
		</>
	);
}

export function ProjectCard({
	project,
	headingLevel = 2,
	priority = false,
}: {
	project: Project;
	headingLevel?: 2 | 3;
	priority?: boolean;
}) {
	const titleId = `project-card-${project.slug}`;
	const path = `/projects/${project.slug}`;

	return (
		<article aria-labelledby={titleId} className="min-w-0">
			<Card
				data-motion-lift
				className="h-full gap-0 overflow-hidden border py-0 shadow-none ring-0 hover:border-foreground/25 hover:shadow-md"
			>
				<CardContent className="flex h-full flex-col p-0">
					<Link
						to={path}
						viewTransition
						tabIndex={-1}
						aria-hidden="true"
						className="block outline-none"
					>
						<ProjectBanner
							project={project}
							priority={priority}
							crop
							className="aspect-auto h-32 sm:h-36"
						/>
					</Link>
					<div className="flex flex-1 flex-col gap-3 border-t p-4 sm:p-5">
						<p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-muted-foreground">
							<span>{project.category}</span>
							<span aria-hidden="true">·</span>
							<span>{project.year}</span>
						</p>
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
							<LinkableHeading
								as={headingLevel === 3 ? "h3" : "h2"}
								anchorId={titleId}
								label={project.title}
								className="wrap-break-word text-2xl font-semibold tracking-tight"
							>
								<Link
									to={path}
									viewTransition
									className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
								>
									{project.title}
								</Link>
							</LinkableHeading>
							{project.status ? (
								<Badge
									variant="secondary"
									className="h-auto min-h-5 max-w-full whitespace-normal font-normal"
								>
									{project.status}
								</Badge>
							) : null}
							{project.slug === "keyzori" ? <KeyzoriLiveSignal /> : null}
						</div>
						<p className="text-sm leading-6 text-muted-foreground">
							{project.description}
						</p>
						<ul
							aria-label={`${project.title} technologies and availability`}
							className="flex flex-wrap gap-2"
						>
							{project.tags.map((tag) => (
								<li key={tag}>
									<TechnologyBadge name={tag} />
								</li>
							))}
						</ul>
					</div>
					<div className="flex flex-wrap items-center gap-2 border-t bg-muted/20 px-4 py-2.5 sm:px-5">
						<Link
							to={path}
							viewTransition
							aria-label={`Details about ${project.title}`}
							className={cn(
								buttonVariants({ variant: "secondary", size: "sm" }),
								"min-h-11",
							)}
						>
							Details
							<ArrowRight aria-hidden="true" className="size-4" />
						</Link>
						<ProjectLinks project={project} className="justify-start" compact />
					</div>
				</CardContent>
			</Card>
		</article>
	);
}
