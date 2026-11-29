import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import type { Project } from "../../config";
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
}: {
	project: Project;
	className?: string;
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
						buttonVariants({ variant: "outline" }),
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
						aria-label={`Read about ${project.title}`}
						className="block outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
					>
						<ProjectBanner
							project={project}
							priority={priority}
							className="aspect-auto h-32 sm:h-36 [&_img]:object-center"
						/>
					</Link>
					<div
						className="flex flex-1 flex-col gap-3 border-t p-4 text-left sm:p-5"
					>
						<div className="min-w-0 space-y-2">
							<p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-muted-foreground">
								<span>{project.category}</span>
								<span aria-hidden="true">/</span>
								<span>{project.year}</span>
							</p>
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
									className="h-auto min-h-5 max-w-full whitespace-normal text-center font-normal"
								>
									{project.status}
								</Badge>
							) : null}
						</div>
						<div className="flex min-w-0 flex-1 flex-col gap-3">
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
							<div className="mt-auto flex flex-wrap items-center gap-2">
								<Link
									to={path}
									viewTransition
									className={cn(
										buttonVariants({ variant: "ghost" }),
										"h-auto min-h-11 max-w-full whitespace-normal text-center transition-none",
									)}
								>
									Read about the project
									<ArrowRight aria-hidden="true" className="size-4 shrink-0" />
								</Link>
								<ProjectLinks project={project} className="justify-start" />
							</div>
						</div>
					</div>
				</CardContent>
			</Card>
		</article>
	);
}
