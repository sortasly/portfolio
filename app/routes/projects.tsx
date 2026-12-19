import { ArrowRight } from "lucide-react";
import { useMemo } from "react";
import { Link, useLoaderData, useSearchParams } from "react-router";
import config, { type Project } from "../../config";
import { LinkableHeading } from "../components/linkable-heading";
import { PageHeading } from "../components/page-heading";
import { PageMeta } from "../components/page-meta";
import { ProjectCard } from "../components/project-card";
import { Button, buttonVariants } from "../components/ui/button";
import type { projectsLoader } from "../lib/content-context";
import { cn } from "../lib/utils";

export default function Projects() {
	const { featured, more, count } = useLoaderData<typeof projectsLoader>();
	const [searchParams, setSearchParams] = useSearchParams();
	const activeTag = searchParams.get("tag")?.trim() ?? "";

	const tags = useMemo(() => {
		const seen = new Map<string, string>();
		for (const project of [...featured, ...more]) {
			for (const tag of project.tags) {
				const key = tag.toLowerCase();
				if (!seen.has(key)) seen.set(key, tag);
			}
		}
		return [...seen.values()].sort((a, b) => a.localeCompare(b));
	}, [featured, more]);

	const matchesTag = (project: Project) =>
		!activeTag ||
		project.tags.some((tag) => tag.toLowerCase() === activeTag.toLowerCase());

	const visibleFeatured = featured.filter(matchesTag);
	const visibleMore = more.filter(matchesTag);
	const visibleCount = visibleFeatured.length + visibleMore.length;

	const selectTag = (tag: string | null) => {
		const next = new URLSearchParams(searchParams);
		if (tag) next.set("tag", tag);
		else next.delete("tag");
		setSearchParams(next, { replace: true });
	};

	const eyebrow = activeTag
		? `${config.projects.sectionTag} / ${String(visibleCount).padStart(2, "0")} of ${String(count).padStart(2, "0")} projects`
		: `${config.projects.sectionTag} / ${String(count).padStart(2, "0")} projects`;

	return (
		<div className="flex flex-col gap-12">
			<PageMeta
				title="Projects"
				description={config.projects.subtitle}
				path="/projects"
			/>
			<PageHeading
				eyebrow={eyebrow}
				title={config.projects.title}
				description={config.projects.subtitle}
				className="text-center min-[801px]:text-left max-[800px]:[&_p]:mx-auto"
			/>
			{tags.length > 0 ? (
				<fieldset
					aria-label="Filter projects by tag"
					className="m-0 min-w-0 border-0 p-0"
				>
					<div className="flex flex-wrap items-center justify-center gap-2 min-[801px]:justify-start">
						<button
							type="button"
							aria-pressed={!activeTag}
							onClick={() => selectTag(null)}
							className={cn(
								"inline-flex min-h-9 cursor-pointer items-center rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
								!activeTag
									? "border-foreground bg-foreground text-background"
									: "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
							)}
						>
							All
						</button>
						{tags.map((tag) => {
							const pressed = activeTag.toLowerCase() === tag.toLowerCase();
							return (
								<button
									key={tag}
									type="button"
									aria-pressed={pressed}
									onClick={() => selectTag(pressed ? null : tag)}
									className={cn(
										"inline-flex min-h-9 cursor-pointer items-center rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
										pressed
											? "border-foreground bg-foreground text-background"
											: "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
									)}
								>
									{tag}
								</button>
							);
						})}
					</div>
				</fieldset>
			) : null}
			{visibleFeatured.length ? (
				<div className="grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-2">
					{visibleFeatured.map((project, index) => (
						<ProjectCard
							key={project.slug}
							project={project}
							priority={index === 0}
						/>
					))}
				</div>
			) : null}
			{visibleMore.length ? (
				<section aria-labelledby="more-projects" className="space-y-6">
					<LinkableHeading
						anchorId="more-projects"
						label="More projects"
						className="text-center text-2xl font-semibold tracking-tight min-[801px]:text-left"
					>
						{visibleFeatured.length
							? "More from the workbench."
							: "From the workbench."}
					</LinkableHeading>
					<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
						{visibleMore.map((project, index) => (
							<ProjectCard
								key={project.slug}
								project={project}
								headingLevel={3}
								priority={!visibleFeatured.length && index === 0}
							/>
						))}
					</div>
				</section>
			) : null}
			{count > 0 && visibleCount === 0 ? (
				<div className="flex flex-col items-center gap-4 rounded-xl border bg-card/50 px-6 py-12 text-center">
					<p className="text-sm text-muted-foreground">
						No projects match the tag &ldquo;{activeTag}&rdquo;.
					</p>
					<Button
						type="button"
						variant="outline"
						className="min-h-10"
						onClick={() => selectTag(null)}
					>
						Clear filter
					</Button>
				</div>
			) : null}
			{count === 0 ? (
				<p className="text-center text-muted-foreground">
					Project write-ups are on the way. Come back soon to see what I&apos;m
					building.
				</p>
			) : null}
			<div className="flex flex-col items-center gap-5 border-t pt-8 text-center min-[801px]:flex-row min-[801px]:justify-between min-[801px]:text-left">
				<div className="space-y-2">
					<LinkableHeading
						anchorId="get-in-touch"
						label="Good things start with a conversation"
						className="text-xl font-semibold tracking-tight"
					>
						Good things start with a conversation.
					</LinkableHeading>
					<p className="text-sm leading-6 text-muted-foreground">
						Got an idea, a question, or something to build?
					</p>
				</div>
				<Link
					to="/contact"
					viewTransition
					className={cn(
						buttonVariants({ variant: "outline" }),
						"min-h-11 shrink-0 transition-none",
					)}
				>
					Get in touch
					<ArrowRight aria-hidden="true" className="size-4" />
				</Link>
			</div>
		</div>
	);
}
