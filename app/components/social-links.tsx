import { ChevronDown, ExternalLink } from "lucide-react";
import { useId, useState } from "react";
import config, { type SocialLink } from "../../config";
import { cn } from "../lib/utils";
import { ConfigIcon } from "./config-icon";
import { buttonVariants } from "./ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

const SOCIAL_COLUMNS = 4;

export function SocialLinks({
	className,
	placement = "footer",
}: {
	className?: string;
	placement?: "profile" | "footer";
}) {
	const [expanded, setExpanded] = useState(false);
	const extraId = useId();
	const iconGrid = placement === "profile";
	const links = config.profile.socials.links.filter(
		(social: SocialLink) => iconGrid || !social.profileOnly,
	);

	if (!iconGrid) {
		return (
			<div className={className}>
				<SocialLinkGroup links={links} iconGrid={false} />
			</div>
		);
	}

	const extra = links.slice(SOCIAL_COLUMNS);

	return (
		<div
			className={cn("flex w-full flex-col items-center gap-1.5", className)}
			data-more-socials
			data-expanded={expanded}
		>
			<div className="flex w-full max-w-52 flex-wrap items-center justify-between gap-x-2">
				<p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
					{config.profile.socials.title}
				</p>
				{extra.length > 0 && (
					<button
						type="button"
						aria-expanded={expanded}
						aria-controls={extraId}
						className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-muted-foreground hover:bg-accent/60 hover:text-foreground"
						onClick={() => setExpanded((value) => !value)}
					>
						{expanded ? "Hide all" : "Show all"}
						<span className="sr-only">
							{expanded ? " extra social links" : " social links"}
						</span>
						<ChevronDown
							aria-hidden="true"
							className={cn(
								"size-3.5 motion-safe:transition-transform",
								expanded && "rotate-180",
							)}
						/>
					</button>
				)}
			</div>
			<SocialLinkGroup links={links.slice(0, SOCIAL_COLUMNS)} iconGrid />
			{extra.length > 0 && (
				<div
					id={extraId}
					hidden={!expanded}
					className="w-full [&>div]:mx-auto"
				>
					<SocialLinkGroup links={extra} iconGrid />
				</div>
			)}
		</div>
	);
}

function SocialLinkGroup({
	links,
	iconGrid,
}: {
	links: SocialLink[];
	iconGrid: boolean;
}) {
	const remaining = links.length % SOCIAL_COLUMNS;
	const partialRowStart = links.length - remaining;

	return (
		<div
			className={
				iconGrid
					? "grid w-full max-w-52 grid-cols-8 justify-items-center gap-y-1.5"
					: "flex flex-wrap items-center justify-center gap-2"
			}
		>
			{links.map((social, index) => {
				const link = {
					href: social.url,
					target: "_blank",
					rel: "noopener noreferrer",
					"aria-label": `${social.platform} (opens in a new tab)`,
					"data-motion-lift": iconGrid || undefined,
					className: buttonVariants({
						variant: "outline",
						size: iconGrid ? "icon-lg" : "default",
						className: iconGrid
							? "col-span-2 max-w-full"
							: "min-h-10 gap-2 px-3 text-sm",
					}),
				};
				const icon = (
					<ConfigIcon
						image={social.icon}
						className={
							social.platform === "Snapchat"
								? "[&_img]:rounded-sm [&_img]:bg-[#fffc00]"
								: undefined
						}
						fallback={
							["GitHub", "Discord"].includes(social.platform) ? (
								<svg viewBox="0 0 24 24" aria-hidden="true">
									<use
										href={`/public/img/technologies.svg#${social.platform.toLowerCase()}`}
									/>
								</svg>
							) : (
								<ExternalLink />
							)
						}
					/>
				);

				// Each icon spans two tracks so odd-length rows can start between columns.
				const columnStart =
					remaining > 0 && index === partialRowStart
						? SOCIAL_COLUMNS - remaining + 1
						: undefined;

				return iconGrid ? (
					<Tooltip key={social.platform}>
						<TooltipTrigger
							render={<a {...link} style={{ gridColumnStart: columnStart }} />}
						>
							{icon}
						</TooltipTrigger>
						<TooltipContent>{social.platform}</TooltipContent>
					</Tooltip>
				) : (
					<a key={social.platform} {...link}>
						{icon}
						{social.platform}
					</a>
				);
			})}
		</div>
	);
}
