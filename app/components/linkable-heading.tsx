import type { ReactNode } from "react";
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
	return (
		<div className={cn("linkable-heading", wrapperClassName)}>
			<a
				className="heading-permalink"
				href={`#${encodeURIComponent(anchorId)}`}
				aria-label={`Copy link to ${label.trim().replace(/\.$/, "")}`}
				data-heading-permalink
			/>
			<Heading id={id} className={className}>
				{children}
			</Heading>
		</div>
	);
}
