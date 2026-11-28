import { ArrowRight, ChevronDown } from "lucide-react";
import { type MouseEvent, useEffect, useState } from "react";
import { Link } from "react-router";
import config, { type SpecificationGroup, type Tool } from "../../config";
import { PageHeading } from "../components/page-heading";
import { PageMeta } from "../components/page-meta";
import { TechnologyIcon } from "../components/technology-badge";
import { buttonVariants } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { cn } from "../lib/utils";

function SectionHeading({ id, title }: { id: string; title: string }) {
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return;
		const timeout = window.setTimeout(() => setCopied(false), 1800);
		return () => window.clearTimeout(timeout);
	}, [copied]);

	function copyLink(event: MouseEvent<HTMLAnchorElement>) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		// Keep the native fragment link usable when clipboard access is unavailable.
		void navigator.clipboard?.writeText(event.currentTarget.href).then(
			() => setCopied(true),
			() => setCopied(false),
		);
	}

	return (
		<div className="group/section-heading relative inline-block max-w-full align-top">
			<a
				href={`#${id}`}
				aria-label={`Copy link to ${title.replace(/\.$/, "")}`}
				onClick={copyLink}
				className="absolute inset-y-0 end-full flex items-center rounded pe-2 text-lg font-medium text-muted-foreground transition-opacity hover:text-foreground focus-visible:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover/section-heading:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:focus-visible:opacity-100"
			>
				#
			</a>
			<h2 id={`${id}-title`} className="text-2xl font-semibold tracking-tight">
				{title}
			</h2>
			<span
				role="status"
				className="pointer-events-none absolute bottom-full start-0 whitespace-nowrap text-xs text-muted-foreground"
			>
				{copied ? "Link copied" : ""}
			</span>
		</div>
	);
}

function ToolTile({ tool }: { tool: Tool }) {
	const description = tool.description?.trim();
	const label = (
		<>
			<TechnologyIcon
				name={tool.name}
				image={tool.icon}
				className="size-5 shrink-0 object-contain"
			/>
			<span className="min-w-0 flex-1 wrap-break-word">{tool.name}</span>
		</>
	);
	return (
		<Card className="gap-0 rounded-xl py-0 shadow-none transition-[border-color] duration-150 hover:border-foreground/25 motion-reduce:transition-none">
			<CardContent className="p-0">
				{description ? (
					<details data-tool-disclosure className="group/tool">
						<summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
							{label}
							<ChevronDown
								aria-hidden="true"
								className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-open/tool:rotate-180 motion-reduce:transition-none"
							/>
						</summary>
						<p className="border-t px-3 py-3 text-left text-sm leading-6 text-muted-foreground">
							{description}
						</p>
					</details>
				) : (
					<div className="flex min-h-14 items-center gap-2 px-3 py-3 text-left text-sm font-medium">
						{label}
					</div>
				)}
			</CardContent>
		</Card>
	);
}

function ToolSection({
	id,
	title,
	description,
	tools,
}: {
	id: string;
	title: string;
	description: string;
	tools: Tool[];
}) {
	return (
		<section
			id={id}
			aria-labelledby={`${id}-title`}
			className="scroll-mt-[var(--anchor-offset)] space-y-6"
		>
			<div className="space-y-2 text-center min-[801px]:text-left">
				<SectionHeading id={id} title={title} />
				<p className="text-sm leading-6 text-muted-foreground">{description}</p>
			</div>
			{tools.length > 0 ? (
				<ul className="grid grid-cols-1 items-start gap-3 min-[375px]:grid-cols-2 min-[1100px]:grid-cols-3">
					{tools.map((tool) => (
						<li key={tool.name} className="min-w-0">
							<ToolTile tool={tool} />
						</li>
					))}
				</ul>
			) : (
				<p className="text-center text-sm leading-6 text-muted-foreground min-[801px]:text-left">
					No tools have been added to this section yet.
				</p>
			)}
		</section>
	);
}

function SpecificationSection({
	id,
	title,
	description,
	groups,
	emptyMessage,
}: {
	id: string;
	title: string;
	description: string;
	groups: SpecificationGroup[];
	emptyMessage: string;
}) {
	return (
		<section
			id={id}
			aria-labelledby={`${id}-title`}
			className="scroll-mt-[var(--anchor-offset)] space-y-6"
		>
			<div className="space-y-2 text-center min-[801px]:text-left">
				<SectionHeading id={id} title={title} />
				<p className="text-sm leading-6 text-muted-foreground">{description}</p>
			</div>
			{groups.length > 0 ? (
				<div className="@container">
					<div className="grid gap-3 @[34rem]:grid-cols-3">
						{groups.map((group) => (
							<Card key={group.title} className="min-w-0 py-0 shadow-none">
								<CardContent className="space-y-3 p-4">
									<h3 className="text-sm font-semibold">{group.title}</h3>
									<dl className="space-y-3 border-t pt-3">
										{group.items.map((item) => (
											<div key={item.label} className="space-y-1">
												<dt className="text-xs text-muted-foreground">{item.label}</dt>
												<dd className="wrap-break-word text-sm font-medium">{item.value}</dd>
											</div>
										))}
									</dl>
								</CardContent>
							</Card>
						))}
					</div>
				</div>
			) : (
				<p className="text-sm leading-6 text-muted-foreground">{emptyMessage}</p>
			)}
		</section>
	);
}

export default function Uses() {
	return (
		<>
			<PageMeta
				title="Uses"
				description={config.uses.description}
				path="/uses"
			/>
			<div className="flex flex-col gap-12 min-[801px]:gap-14">
				<PageHeading
					eyebrow="The everyday workbench"
					title={
						<>
							The tools.
							<br />
							<span className="text-muted-foreground">The setup.</span>
						</>
					}
					description={config.uses.description}
				/>

				<div className="flex min-w-0 flex-col gap-14 min-[801px]:gap-16">
					<ToolSection
						id="languages"
						title="Languages."
						description="The languages I use and know."
						tools={config.uses.languages}
					/>
					<ToolSection
						id="development"
						title="Development tools."
						description="The runtimes, databases, and tools in my stack."
						tools={config.uses.development}
					/>
					<SpecificationSection
						id="pc"
						title="My PC & hardware."
						description="The machine, peripherals, and setup at my desk."
						groups={config.uses.pc}
						emptyMessage="PC and hardware specifications haven't been added yet."
					/>
					<ToolSection
						id="infrastructure"
						title="Infrastructure."
						description="Where I host and deliver my sites and services."
						tools={config.uses.infrastructure}
					/>
					<ToolSection
						id="software"
						title="Everyday software."
						description="The apps I use for projects, community, and everything around them."
						tools={config.uses.software}
					/>
				</div>

				<div className="flex flex-col items-center gap-5 border-t pt-8 text-center min-[801px]:flex-row min-[801px]:justify-between min-[801px]:text-left">
					<div className="space-y-1">
						<h2 className="text-lg font-semibold">
							What am I building with it?
						</h2>
						<p className="text-sm text-muted-foreground">
							Take a look at the tools in practice.
						</p>
					</div>
					<Link
						to="/projects"
						className={cn(
							buttonVariants({ variant: "outline" }),
							"h-auto min-h-11 max-w-full shrink-0 whitespace-normal text-center transition-none",
						)}
					>
						Explore my projects
						<ArrowRight aria-hidden="true" className="size-4 shrink-0" />
					</Link>
				</div>
			</div>
		</>
	);
}
