import { ArrowRight, NotebookPen } from "lucide-react";
import { Suspense, useMemo } from "react";
import { Await, Link, useLoaderData, useSearchParams } from "react-router";
import config from "../../config";
import { LinkableHeading } from "../components/linkable-heading";
import { PageHeading } from "../components/page-heading";
import { PageMeta } from "../components/page-meta";
import { Badge } from "../components/ui/badge";
import { Button, buttonVariants } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import type { notesLoader, NoteSummary } from "../lib/content-context";
import { cn } from "../lib/utils";

export default function Notes() {
	const { notes } = useLoaderData<typeof notesLoader>();
	return (
		<div className="flex flex-col gap-10 min-[801px]:gap-12">
			<PageMeta
				title="Notes"
				description={config.notes.subtitle}
				path="/notes"
			/>
			<PageHeading
				eyebrow="The notebook"
				title={config.notes.title}
				description={config.notes.subtitle}
				className="text-center min-[801px]:text-left max-[800px]:[&_p]:mx-auto"
			/>
			{Array.isArray(notes) ? (
				<NotesList notes={notes} />
			) : (
				<Suspense fallback={<NotesSkeleton />}>
					<Await
						resolve={notes}
						errorElement={
							<p className="text-sm text-muted-foreground" role="status">
								Couldn&apos;t load the notes.{" "}
								<Link to="/notes" reloadDocument className="underline">
									Try again
								</Link>
							</p>
						}
					>
						{(entries: NoteSummary[]) => <NotesList notes={entries} />}
					</Await>
				</Suspense>
			)}
			<div className="flex flex-col items-center gap-5 border-t pt-8 text-center min-[801px]:flex-row min-[801px]:justify-between min-[801px]:text-left">
				<div className="space-y-2">
					<LinkableHeading
						anchorId="explore-the-work"
						label="More of a hands-on person?"
						className="text-xl font-semibold tracking-tight"
					>
						More of a hands-on person?
					</LinkableHeading>
					<p className="text-sm leading-6 text-muted-foreground">
						Take a look at the projects behind the notes.
					</p>
				</div>
				<Link
					to="/projects"
					viewTransition
					className={cn(
						buttonVariants({ variant: "outline" }),
						"min-h-11 shrink-0 transition-none",
					)}
				>
					Explore the work
					<ArrowRight aria-hidden="true" className="size-4" />
				</Link>
			</div>
		</div>
	);
}

function NotesSkeleton() {
	return (
		<div role="status" aria-label="Loading notes" className="space-y-5">
			<span className="sr-only">Loading notes…</span>
			{[0, 1].map((item) => (
				<Card key={item} className="border py-0 shadow-none ring-0">
					<CardContent className="flex flex-col items-center gap-5 p-6 min-[801px]:items-start min-[801px]:p-8">
						<div className="flex items-center gap-3">
							<div className="h-5 w-16 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
							<div className="h-4 w-24 animate-pulse rounded bg-muted motion-reduce:animate-none" />
							<div className="h-4 w-16 animate-pulse rounded bg-muted motion-reduce:animate-none" />
						</div>
						<div className="w-full max-w-2xl space-y-3">
							<div className="mx-auto h-7 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none min-[801px]:mx-0" />
							<div className="h-4 w-full animate-pulse rounded bg-muted/80 motion-reduce:animate-none" />
							<div className="mx-auto h-4 w-5/6 animate-pulse rounded bg-muted/80 motion-reduce:animate-none min-[801px]:mx-0" />
						</div>
						<div className="h-4 w-28 animate-pulse rounded bg-muted motion-reduce:animate-none" />
					</CardContent>
				</Card>
			))}
		</div>
	);
}

function NotesList({ notes }: { notes: NoteSummary[] }) {
	const [searchParams, setSearchParams] = useSearchParams();
	const activeTag = searchParams.get("tag")?.trim() ?? "";

	const tags = useMemo(() => {
		const seen = new Map<string, string>();
		for (const note of notes) {
			const tag = note.tag?.trim();
			if (!tag) continue;
			const key = tag.toLowerCase();
			if (!seen.has(key)) seen.set(key, tag);
		}
		return [...seen.values()].sort((a, b) => a.localeCompare(b));
	}, [notes]);

	const filteredNotes = useMemo(
		() =>
			activeTag
				? notes.filter(
						(note) => note.tag.toLowerCase() === activeTag.toLowerCase(),
					)
				: notes,
		[notes, activeTag],
	);

	const selectTag = (tag: string | null) => {
		const next = new URLSearchParams(searchParams);
		if (tag) next.set("tag", tag);
		else next.delete("tag");
		setSearchParams(next, { replace: true });
	};

	if (!notes.length) {
		return (
			<Card className="py-0 shadow-none">
				<CardContent className="flex flex-col items-center gap-4 px-6 py-12 text-center">
					<NotebookPen
						aria-hidden="true"
						className="size-7 text-muted-foreground"
					/>
					<LinkableHeading
						anchorId="notes-coming-soon"
						label="A fresh page"
						className="text-2xl font-semibold tracking-tight"
					>
						A fresh page.
					</LinkableHeading>
					<p className="max-w-md text-sm leading-7 text-muted-foreground">
						No notes published just yet. This is where I&apos;ll share small
						discoveries, development notes, and things learned along the way.
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-6">
			{tags.length > 0 ? (
				<fieldset
					aria-label="Filter notes by tag"
					className="m-0 min-w-0 border-0 p-0"
				>
					<div className="flex flex-wrap items-center justify-center gap-2 min-[801px]:justify-start">
						<button
							type="button"
							aria-pressed={!activeTag}
							onClick={() => selectTag(null)}
							className={cn(
								"inline-flex min-h-9 cursor-pointer items-center rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
								!activeTag
									? "border-foreground bg-foreground text-background"
									: "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
							)}
						>
							All
						</button>
						{tags.map((tag) => {
							const pressed = activeTag.toLowerCase() === tag.toLowerCase();
							return (
								<button
									key={tag}
									type="button"
									aria-pressed={pressed}
									onClick={() => selectTag(pressed ? null : tag)}
									className={cn(
										"inline-flex min-h-9 cursor-pointer items-center rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
										pressed
											? "border-foreground bg-foreground text-background"
											: "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
									)}
								>
									{tag}
								</button>
							);
						})}
					</div>
				</fieldset>
			) : null}
			{filteredNotes.length ? (
				<div className="space-y-5">
					{filteredNotes.map((note) => (
						<article key={note.slug} aria-labelledby={`note-${note.slug}`}>
							<Link
								to={`/notes/${note.slug}`}
								viewTransition
								className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
							>
								<Card
									data-motion-lift
									className="border py-0 shadow-none ring-0 hover:border-foreground/25 hover:shadow-md"
								>
									<CardContent className="flex flex-col items-center gap-5 p-6 text-center min-[801px]:items-start min-[801px]:p-8 min-[801px]:text-left">
										<div className="flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground min-[801px]:justify-start">
											<Badge
												variant="secondary"
												className="h-auto min-h-5 max-w-full whitespace-normal text-center"
											>
												{note.tag}
											</Badge>
											<time dateTime={note.date}>{note.dateLabel}</time>
											<span>{note.readTime} min read</span>
										</div>
										<div className="max-w-2xl space-y-3">
											<h2
												id={`note-${note.slug}`}
												className="text-2xl font-semibold tracking-tight wrap-break-word"
											>
												{note.title}
											</h2>
											<p className="text-sm leading-7 text-muted-foreground">
												{note.description}
											</p>
										</div>
										<span className="inline-flex items-center gap-2 text-sm font-medium">
											Read the note
											<ArrowRight aria-hidden="true" className="size-4" />
										</span>
									</CardContent>
								</Card>
							</Link>
						</article>
					))}
				</div>
			) : (
				<Card className="py-0 shadow-none">
					<CardContent className="flex flex-col items-center gap-4 px-6 py-12 text-center">
						<p className="text-sm text-muted-foreground">
							No notes match the tag &ldquo;{activeTag}&rdquo;.
						</p>
						<Button
							type="button"
							variant="outline"
							className="min-h-10"
							onClick={() => selectTag(null)}
						>
							Clear filter
						</Button>
					</CardContent>
				</Card>
			)}
		</div>
	);
}
