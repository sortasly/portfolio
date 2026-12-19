import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router";

export interface PaginationItem {
	slug: string;
	title: string;
	description?: string;
}

export function ArticlePagination({
	previous,
	next,
	ariaLabel,
	basePath,
}: {
	previous: PaginationItem | null;
	next: PaginationItem | null;
	ariaLabel: string;
	basePath: string;
}) {
	if (!previous && !next) return null;

	return (
		<nav
			aria-label={ariaLabel}
			className="grid gap-4 border-t pt-8 sm:grid-cols-2 print:hidden"
		>
			{previous ? (
				<Link
					to={`${basePath}/${previous.slug}`}
					viewTransition
					data-motion-lift
					className="group flex min-w-0 flex-col justify-between gap-2 rounded-xl border bg-card p-5 text-left transition-colors hover:border-foreground/25 hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
				>
					<span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
						<ArrowLeft aria-hidden="true" className="size-3.5 shrink-0" />
						Previous
					</span>
					<span className="wrap-break-word text-base font-semibold tracking-tight text-foreground">
						{previous.title}
					</span>
				</Link>
			) : (
				<div aria-hidden="true" className="hidden sm:block" />
			)}
			{next ? (
				<Link
					to={`${basePath}/${next.slug}`}
					viewTransition
					data-motion-lift
					className="group flex min-w-0 flex-col justify-between gap-2 rounded-xl border bg-card p-5 text-right transition-colors hover:border-foreground/25 hover:bg-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none sm:items-end"
				>
					<span className="inline-flex items-center justify-end gap-1.5 font-mono text-xs text-muted-foreground">
						Next
						<ArrowRight aria-hidden="true" className="size-3.5 shrink-0" />
					</span>
					<span className="wrap-break-word text-base font-semibold tracking-tight text-foreground">
						{next.title}
					</span>
				</Link>
			) : (
				<div aria-hidden="true" className="hidden sm:block" />
			)}
		</nav>
	);
}
