import { ArrowRight, ExternalLink, FileText } from "lucide-react";
import { useState } from "react";
import { Link, useLoaderData, useRouteLoaderData } from "react-router";
import config from "../../config";
import { LinkableHeading } from "../components/linkable-heading";
import { LiveClock } from "../components/live-clock";
import { PageHeading } from "../components/page-heading";
import { PageMeta } from "../components/page-meta";
import { ResumePreviewModal } from "../components/resume-preview-modal";
import { SiteAvatar } from "../components/site-avatar";
import { SocialLinks } from "../components/social-links";
import { TechnologyIcon } from "../components/technology-badge";
import { Badge } from "../components/ui/badge";
import { Button, buttonVariants } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import {
	type aboutLoader,
	resolvePublicAsset,
	type rootLoader,
} from "../lib/content-context";
import { cn } from "../lib/utils";

const principles = [
	{
		number: "01",
		title: "Make it dependable.",
		description:
			"Backend systems, infrastructure, and the details that keep things running.",
	},
	{
		number: "02",
		title: "Keep it useful.",
		description:
			"Developer tools that solve real problems and make complicated things feel simple.",
	},
	{
		number: "03",
		title: "Bring people together.",
		description:
			"Software and communities that make a little more room for connection.",
	},
];

const profileDetails = [
	{ label: "Based in", value: config.profile.location },
	{ label: "Pronouns", value: config.profile.pronouns },
	{ label: "Age", value: config.profile.age },
];

const experience = config.about.experience;
const profileUrl = new URL("/about", config.site.url).href;
const profileSchema = {
	"@context": "https://schema.org",
	"@type": "ProfilePage",
	url: profileUrl,
	mainEntity: {
		"@type": "Person",
		"@id": new URL("/about#cooper", config.site.url).href,
		name: config.profile.name,
		alternateName: config.profile.formerHandle,
		url: config.site.url,
		description: config.profile.bio,
		image: new URL(config.profile.avatar.url, config.site.url).href,
		sameAs: config.profile.socials.links
			.filter((link) => ["GitHub", "Twitch", "Reddit"].includes(link.platform))
			.map((link) => link.url),
	},
};
const profileJson = JSON.stringify(profileSchema).replaceAll("<", "\\u003c");

const toolkit = Array.from(
	new Map(
		[...config.uses.languages, ...config.uses.development].map((tool) => [
			tool.name,
			tool,
		]),
	).values(),
);

export default function About() {
	const loaderData = useLoaderData<typeof aboutLoader>();
	const rootData = useRouteLoaderData<typeof rootLoader>("root");
	const resumeUrl = resolvePublicAsset(
		"/public/resume.pdf",
		rootData?.publicAssets,
	);
	const [resumePreviewOpen, setResumePreviewOpen] = useState(false);

	return (
		<>
			<PageMeta
				title="About"
				description={config.about.description}
				path="/about"
			/>
			<script type="application/ld+json">{profileJson}</script>
			<div className="grid gap-12 min-[801px]:grid-cols-[14rem_minmax(0,1fr)] min-[801px]:gap-x-8 min-[1280px]:grid-cols-[16rem_minmax(0,1fr)] min-[1280px]:gap-x-12">
				<aside
					data-profile-rail
					aria-labelledby="profile-name"
					className="mx-auto w-full min-w-0 max-w-sm self-start min-[1280px]:p-1.5"
				>
					<Card className="gap-0 py-0 shadow-none">
						<CardContent className="flex flex-col items-center px-5 py-6 text-center">
							<SiteAvatar size="lg" className="mx-auto" />
							<p
								id="profile-name"
								className="mt-4 text-2xl font-semibold tracking-tight"
							>
								{config.profile.name}
							</p>
							<p className="mt-1 text-sm leading-6 text-muted-foreground">
								{config.profile.role}
							</p>
							<p className="mt-2 text-xs text-muted-foreground">
								Previously online as {config.profile.formerHandle}.
							</p>

							<dl className="mt-6 w-full space-y-3 border-t pt-5 text-sm">
								{profileDetails.map((detail) => (
									<div
										key={detail.label}
										className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3"
									>
										<dt className="text-left text-muted-foreground">
											{detail.label}
										</dt>
										<dd className="min-w-0 wrap-break-word text-right font-medium">
											{detail.value}
										</dd>
									</div>
								))}
								<div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
									<dt className="text-left text-muted-foreground">
										Current time
									</dt>
									<dd className="min-w-0 text-right">
										<LiveClock
											timeZone={config.profile.timeZone}
											initialTime={loaderData.now}
										/>
									</dd>
								</div>
							</dl>

							<div className="mt-6 flex w-full flex-col items-center gap-3 border-t pt-5 print:hidden">
								<Button
									type="button"
									variant="outline"
									onClick={() => setResumePreviewOpen(true)}
									className="min-h-11 w-full max-w-52"
								>
									<FileText aria-hidden="true" className="size-4" />
									Preview resume
								</Button>
								<a
									href={resumeUrl}
									target="_blank"
									rel="noopener noreferrer"
									className={cn(
										buttonVariants({ variant: "outline" }),
										"min-h-11 w-full max-w-52",
									)}
								>
									View resume
									<span className="sr-only"> (opens in a new tab)</span>
									<ExternalLink aria-hidden="true" className="size-4" />
								</a>
								<SocialLinks placement="profile" />
							</div>
						</CardContent>
					</Card>
				</aside>
				<div className="flex min-w-0 flex-col gap-12 text-center min-[801px]:gap-16 min-[801px]:text-left">
					<div
						id="introduction"
						className="flex scroll-mt-[var(--anchor-offset)] flex-col gap-8"
					>
						<PageHeading
							anchorId="introduction"
							anchorLabel="Introduction"
							headingId="page-title"
							eyebrow={config.about.title}
							title={
								<>
									A curious mind.
									<br />
									<span className="text-muted-foreground">
										A builder at heart.
									</span>
								</>
							}
							description={config.about.lead}
						/>
						<div className="flex max-w-[65ch] flex-col gap-6 text-base leading-8 text-muted-foreground">
							{config.about.paragraphs.map((paragraph) => (
								<p key={paragraph}>{paragraph}</p>
							))}
						</div>
					</div>

					<section
						id="approach"
						aria-labelledby="approach-title"
						className="flex scroll-mt-[var(--anchor-offset)] flex-col gap-7 border-t pt-10"
					>
						<div className="space-y-2">
							<p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
								The approach
							</p>
							<LinkableHeading
								anchorId="approach"
								label="How I like to build"
								id="approach-title"
								className="text-2xl font-semibold tracking-tight"
							>
								How I like to build.
							</LinkableHeading>
						</div>
						<ol className="space-y-8">
							{principles.map((principle) => (
								<li
									key={principle.number}
									className="flex flex-col items-center gap-3 min-[801px]:flex-row min-[801px]:items-start min-[801px]:gap-8"
								>
									<span
										aria-hidden="true"
										className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/50 font-mono text-xs text-muted-foreground"
									>
										{principle.number}
									</span>
									<div className="space-y-2">
										<LinkableHeading
											as="h3"
											anchorId={`principle-${principle.number}`}
											label={principle.title}
											className="font-medium"
										>
											{principle.title}
										</LinkableHeading>
										<p className="text-base leading-7 text-muted-foreground">
											{principle.description}
										</p>
									</div>
								</li>
							))}
						</ol>
					</section>

					<section
						id="toolkit"
						aria-labelledby="toolkit-title"
						className="flex scroll-mt-[var(--anchor-offset)] flex-col gap-6 border-t pt-10"
					>
						<div className="flex flex-wrap items-center justify-center gap-3 min-[801px]:justify-between">
							<LinkableHeading
								anchorId="toolkit"
								label="My toolkit"
								id="toolkit-title"
								className="text-2xl font-semibold tracking-tight"
							>
								My toolkit.
							</LinkableHeading>
							{experience && (
								<Badge variant="outline" className="font-normal">
									{experience} building
								</Badge>
							)}
						</div>
						<p className="text-sm leading-6 text-muted-foreground">
							The languages and tools I reach for.
						</p>
						<ul
							aria-label="My toolkit"
							className="flex flex-wrap justify-center gap-2 min-[801px]:justify-start"
						>
							{toolkit.map((tool) => (
								<li key={tool.name}>
									<Badge
										variant="outline"
										className="h-auto min-h-10 gap-2 px-3 py-2 font-normal"
									>
										<TechnologyIcon
											name={tool.name}
											image={tool.icon}
											className="size-4 shrink-0 object-contain"
										/>
										{tool.name}
									</Badge>
								</li>
							))}
						</ul>
						<Link
							to="/tools"
							viewTransition
							className={cn(
								buttonVariants({ variant: "outline", size: "sm" }),
								"h-auto min-h-11 max-w-full self-center whitespace-normal text-center transition-none min-[801px]:self-start",
							)}
						>
							All my tools &amp; setup
							<ArrowRight aria-hidden="true" className="size-4 shrink-0" />
						</Link>
					</section>

					<div className="flex flex-col items-center gap-5 border-t pt-10 min-[801px]:flex-row min-[801px]:justify-between">
						<div className="space-y-1">
							<LinkableHeading
								anchorId="enough-about-me"
								label="Enough about me"
								className="text-lg font-semibold"
							>
								Enough about me.
							</LinkableHeading>
							<p className="text-sm text-muted-foreground">
								Have something you&apos;re working on?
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
							Let&apos;s talk
							<ArrowRight aria-hidden="true" className="size-4" />
						</Link>
					</div>
				</div>
			</div>
			<ResumePreviewModal
				open={resumePreviewOpen}
				onClose={() => setResumePreviewOpen(false)}
				resumeUrl={resumeUrl}
			/>
		</>
	);
}
