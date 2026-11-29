import { ChevronDown, ExternalLink } from "lucide-react";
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
	const iconGrid = placement === "profile";
	const links = config.profile.socials.links.filter(
		(social: SocialLink) => placement === "profile" || !social.profileOnly,
	);
	const firstRow = iconGrid ? links.slice(0, SOCIAL_COLUMNS) : links;
	const extra = iconGrid ? links.slice(SOCIAL_COLUMNS) : [];

	return (
		<div className={cn("flex w-full flex-col items-center gap-2", className)}>
			<SocialLinkGroup links={firstRow} iconGrid={iconGrid} />
			{extra.length > 0 && (
				<details className="group/socials flex w-full flex-col" data-more-socials>
					<summary className="order-last mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground hover:bg-accent/60 hover:text-foreground [&::-webkit-details-marker]:hidden">
						<span className="group-open/socials:hidden">
							Show {extra.length} more
						</span>
						<span className="hidden group-open/socials:inline">Show less</span>
						<ChevronDown
							aria-hidden="true"
							className="size-3.5 group-open/socials:rotate-180 motion-safe:transition-transform"
						/>
					</summary>
					<div className="flex justify-center pb-2">
						<SocialLinkGroup links={extra} iconGrid />
					</div>
				</details>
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
