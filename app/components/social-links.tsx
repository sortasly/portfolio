import { ExternalLink } from "lucide-react";
import config from "../../config";
import { cn } from "../lib/utils";
import { ConfigIcon } from "./config-icon";
import { buttonVariants } from "./ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

export function SocialLinks({
	className,
	iconGrid = false,
}: {
	className?: string;
	iconGrid?: boolean;
}) {
	return (
		<div
			className={cn(
				iconGrid
					? "grid w-full max-w-52 grid-cols-4 justify-items-center gap-1.5"
					: "flex flex-wrap items-center justify-center gap-2",
				className,
			)}
		>
			{config.profile.socials.links.map((social) => {
				const link = {
					href: social.url,
					target: "_blank",
					rel: "noopener noreferrer",
					"aria-label": `${social.platform} (opens in a new tab)`,
					className: buttonVariants({
						variant: "outline",
						size: iconGrid ? "icon-lg" : "default",
						className: iconGrid ? "max-w-full" : "min-h-10 gap-2 px-3 text-sm",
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

				return iconGrid ? (
					<Tooltip key={social.platform}>
						<TooltipTrigger render={<a {...link} />}>{icon}</TooltipTrigger>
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
