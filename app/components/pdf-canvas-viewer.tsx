"use client";

import { Download, ExternalLink, FileText } from "lucide-react";
import type {
	PDFDocumentLoadingTask,
	PDFDocumentProxy,
	RenderTask,
} from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";
import { buttonVariants } from "./ui/button";

type ViewerState = "loading" | "ready" | "error";

export default function PdfCanvasViewer({ resumeUrl }: { resumeUrl: string }) {
	const scrollContainerRef = useRef<HTMLDivElement | null>(null);
	const pagesContainerRef = useRef<HTMLDivElement | null>(null);
	const [state, setState] = useState<ViewerState>("loading");
	const [pageCount, setPageCount] = useState(0);
	const [containerWidth, setContainerWidth] = useState(0);

	useEffect(() => {
		const container = scrollContainerRef.current;
		if (!container) return;

		let resizeTimer: number | undefined;
		const measure = () => {
			const nextWidth = Math.floor(container.clientWidth);
			if (nextWidth > 0) setContainerWidth(nextWidth);
		};

		measure();
		const observer = new ResizeObserver(() => {
			window.clearTimeout(resizeTimer);
			resizeTimer = window.setTimeout(measure, 150);
		});
		observer.observe(container);

		return () => {
			window.clearTimeout(resizeTimer);
			observer.disconnect();
		};
	}, []);

	useEffect(() => {
		if (containerWidth <= 0) return;

		let cancelled = false;
		const abortController = new AbortController();
		const renderTasks: RenderTask[] = [];
		let loadingTask: PDFDocumentLoadingTask | null = null;
		let pdfDocument: PDFDocumentProxy | null = null;

		async function renderPdf() {
			setState("loading");
			try {
				const [pdfjs, , response] = await Promise.all([
					import("pdfjs-dist"),
					import("pdfjs-dist/build/pdf.worker.min.mjs"),
					fetch(resumeUrl, { signal: abortController.signal }),
				]);
				if (cancelled) return;
				if (!response.ok) {
					throw new Error(`Failed to fetch resume (${response.status})`);
				}

				const bytes = new Uint8Array(await response.arrayBuffer());
				if (cancelled) return;

				loadingTask = pdfjs.getDocument({
					data: bytes,
					disableFontFace: true,
					useSystemFonts: true,
					verbosity: pdfjs.VerbosityLevel.ERRORS,
				});
				pdfDocument = await loadingTask.promise;
				if (cancelled) {
					void loadingTask.destroy();
					return;
				}

				const pagesHost = pagesContainerRef.current;
				if (!pagesHost) return;
				pagesHost.replaceChildren();
				setPageCount(pdfDocument.numPages);

				const padding = containerWidth < 640 ? 24 : 40;
				const targetWidth = Math.max(containerWidth - padding, 240);
				const pixelRatio = Math.min(window.devicePixelRatio || 1, 2.5);

				for (
					let pageNumber = 1;
					pageNumber <= pdfDocument.numPages;
					pageNumber += 1
				) {
					if (cancelled) return;
					const page = await pdfDocument.getPage(pageNumber);
					if (cancelled) return;

					const baseViewport = page.getViewport({ scale: 1 });
					const cssScale = Math.min(targetWidth / baseViewport.width, 2);
					const cssViewport = page.getViewport({ scale: cssScale });
					const renderViewport = page.getViewport({
						scale: cssScale * pixelRatio,
					});

					const canvas = document.createElement("canvas");
					canvas.width = Math.floor(renderViewport.width);
					canvas.height = Math.floor(renderViewport.height);
					canvas.style.width = `${Math.floor(cssViewport.width)}px`;
					canvas.style.height = `${Math.floor(cssViewport.height)}px`;
					canvas.className =
						"block max-w-full rounded-lg bg-white shadow-lg ring-1 ring-black/10";
					canvas.setAttribute(
						"aria-label",
						`Resume page ${pageNumber} of ${pdfDocument.numPages}`,
					);

					const context = canvas.getContext("2d");
					if (!context) {
						throw new Error("2D canvas context unavailable");
					}

					pagesHost.appendChild(canvas);
					const task = page.render({
						canvas,
						canvasContext: context,
						viewport: renderViewport,
					});
					renderTasks.push(task);
					await task.promise;
					page.cleanup();
				}

				if (!cancelled) setState("ready");
			} catch (error) {
				if (cancelled || abortController.signal.aborted) return;
				if (
					error instanceof Error &&
					error.name === "RenderingCancelledException"
				) {
					return;
				}
				setState("error");
			}
		}

		void renderPdf();

		return () => {
			cancelled = true;
			abortController.abort();
			for (const task of renderTasks) {
				try {
					task.cancel();
				} catch {
					// Ignore cancellation errors on already-finished tasks.
				}
			}
			if (pdfDocument) {
				void pdfDocument.cleanup();
			}
			if (loadingTask) {
				void loadingTask.destroy();
			}
		};
	}, [resumeUrl, containerWidth]);

	if (state === "error") {
		return (
			<div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
				<FileText
					aria-hidden="true"
					className="size-8 text-muted-foreground"
				/>
				<div className="max-w-sm space-y-1.5">
					<p className="text-sm font-medium text-foreground">
						Inline preview couldn&apos;t load on this device.
					</p>
					<p className="text-sm text-muted-foreground">
						Open the PDF directly in a new tab or download a copy below.
					</p>
				</div>
				<div className="flex flex-wrap items-center justify-center gap-2">
					<a
						href={resumeUrl}
						target="_blank"
						rel="noopener noreferrer"
						className={cn(
							buttonVariants({ variant: "default", size: "sm" }),
							"min-h-10 gap-1.5",
						)}
					>
						<ExternalLink aria-hidden="true" className="size-4" />
						Open in new tab
					</a>
					<a
						href={resumeUrl}
						download="Cooper-resume.pdf"
						className={cn(
							buttonVariants({ variant: "outline", size: "sm" }),
							"min-h-10 gap-1.5",
						)}
					>
						<Download aria-hidden="true" className="size-4" />
						Download PDF
					</a>
				</div>
			</div>
		);
	}

	return (
		<div
			ref={scrollContainerRef}
			className="relative flex min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-contain bg-muted/60 p-3 sm:p-5"
		>
			{state === "loading" ? (
				<div
					role="status"
					aria-label="Loading resume preview"
					className="flex w-full max-w-2xl flex-col items-center gap-4"
				>
					<span className="sr-only">Loading resume preview…</span>
					<div className="aspect-[8.5/11] w-full animate-pulse rounded-lg border border-border bg-card/80 motion-reduce:animate-none" />
				</div>
			) : null}
			<div
				ref={pagesContainerRef}
				data-pdf-pages={pageCount || undefined}
				className={cn(
					"flex w-full flex-col items-center gap-4",
					state === "loading" && "sr-only",
				)}
			/>
		</div>
	);
}
