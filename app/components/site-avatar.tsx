import config, { type ImageSource } from "../../config";
import { cn } from "../lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

export function SiteAvatar({
	size = "sm",
	className,
}: {
	size?: "sm" | "lg";
	className?: string;
}) {
	const image: ImageSource = config.profile.avatar;
	const avatarUrl = image.url.trim();
	const dimensions = size === "lg" ? 112 : 32;
	const githubAvatar = avatarUrl.startsWith(
		"https://avatars.githubusercontent.com/",
	);
	const thumbnail = (pixels: number) => {
		const url = new URL(avatarUrl);
		url.searchParams.set("s", String(pixels));
		return url.toString();
	};
	return (
		<Avatar
			className={cn(
				size === "lg" ? "size-24 min-[801px]:size-28" : "size-8",
				className,
			)}
		>
			{avatarUrl ? (
				<AvatarImage
					src={githubAvatar ? thumbnail(dimensions) : avatarUrl}
					srcSet={
						githubAvatar
							? `${thumbnail(dimensions)} 1x, ${thumbnail(dimensions * 2)} 2x, ${thumbnail(dimensions * 3)} 3x`
							: undefined
					}
					alt={image.alt ?? config.profile.name}
					referrerPolicy="no-referrer"
					width={dimensions}
					height={dimensions}
				/>
			) : null}
			<AvatarFallback
				className={cn(
					"bg-secondary font-semibold text-foreground",
					size === "lg" ? "text-4xl" : "text-sm",
				)}
			>
				{config.profile.name.charAt(0)}
			</AvatarFallback>
		</Avatar>
	);
}
