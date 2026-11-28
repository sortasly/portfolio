import { ExternalLink } from "lucide-react";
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
	const remaining = links.length % SOCIAL_COLUMNS;
	const partialRowStart = links.length - remaining;

	return (
		<div
			className={cn(
				iconGrid
					? "grid w-full max-w-52 grid-cols-8 justify-items-center gap-y-1.5"
					: "flex flex-wrap items-center justify-center gap-2",
				className,
			)}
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
