import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { LinkableHeading } from "./linkable-heading";

export function PageHeading({
	anchorId = "page-title",
	anchorLabel,
	headingId,
	eyebrow,
	title,
	description,
	className,
}: {
	anchorId?: string;
	anchorLabel?: string;
	headingId?: string;
	eyebrow?: string;
	title: ReactNode;
	description?: string;
	className?: string;
}) {
	return (
		<header
			data-motion-enter
			className={cn("text-center min-[801px]:text-left", className)}
		>
			{eyebrow ? (
				<p className="mb-5 font-mono text-sm tracking-wide text-muted-foreground">
					{eyebrow}
				</p>
			) : null}
			<LinkableHeading
				as="h1"
				anchorId={anchorId}
				id={headingId}
				label={
					anchorLabel ?? (typeof title === "string" ? title : "page title")
				}
				className="text-[clamp(2.5rem,5.5vw,3.75rem)] leading-[1.1] font-semibold tracking-[-0.05em] text-balance"
			>
				{title}
			</LinkableHeading>
			{description ? (
				<p className="mx-auto mt-6 max-w-[65ch] text-base leading-relaxed text-pretty text-muted-foreground min-[801px]:mx-0">
					{description}
				</p>
			) : null}
		</header>
	);
}
