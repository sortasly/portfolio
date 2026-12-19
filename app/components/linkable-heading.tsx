import { type ReactNode, useId } from "react";
import { cn } from "../lib/utils";

export function LinkableHeading({
	as: Heading = "h2",
	anchorId,
	id = anchorId,
	label,
	children,
	className,
	wrapperClassName,
}: {
	as?: "h1" | "h2" | "h3";
	anchorId: string;
	id?: string;
	label: string;
	children: ReactNode;
	className?: string;
	wrapperClassName?: string;
}) {
	const textId = useId();
	const permalinkLabel = `Copy link to ${label.trim().replace(/\.$/, "")}`;
	return (
		<div className={cn("linkable-heading", wrapperClassName)}>
			<Heading id={id} className={className} aria-labelledby={textId}>
				{/* biome-ignore lint/a11y/useAnchorContent: Accessible name is provided via aria-label so heading textContent stays clean. */}
				<a
					className="heading-permalink"
					href={`#${encodeURIComponent(anchorId)}`}
					aria-label={permalinkLabel}
					data-heading-permalink
				/>
				<span id={textId}>{children}</span>
			</Heading>
		</div>
	);
}
