"use client";

import { Download, ExternalLink, X } from "lucide-react";
import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "../lib/utils";
import { Button, buttonVariants } from "./ui/button";

const PdfCanvasViewer = lazy(() => import("./pdf-canvas-viewer"));

const FOCUSABLE_SELECTOR =
	'a[href], button:not(:disabled), iframe, [tabindex]:not([tabindex="-1"])';

function supportsInlinePdf(): boolean {
	if (typeof navigator === "undefined") return true;
	const ua = navigator.userAgent ?? "";
	const isAndroid = /Android/i.test(ua);
	const isIos = /iPhone|iPad|iPod/i.test(ua);
	const isIpadDesktopMode =
		(/Macintosh/i.test(ua) || navigator.platform === "MacIntel") &&
		navigator.maxTouchPoints > 1;
	if (isAndroid || isIos || isIpadDesktopMode) return false;
	if ("pdfViewerEnabled" in navigator && !navigator.pdfViewerEnabled) {
		return false;
	}
	return true;
}

export function ResumePreviewModal({
	open,
	onClose,
	resumeUrl,
}: {
	open: boolean;
	onClose: () => void;
	resumeUrl: string;
}) {
	const titleId = useId();
	const dialogRef = useRef<HTMLDivElement | null>(null);
	const closeButtonRef = useRef<HTMLButtonElement | null>(null);
	const previousFocusRef = useRef<HTMLElement | null>(null);
	const [mounted, setMounted] = useState(false);
	const [useNativeIframe, setUseNativeIframe] = useState(true);

	useEffect(() => {
		setMounted(true);
		setUseNativeIframe(supportsInlinePdf());
	}, []);

	useEffect(() => {
		if (!open) return;

		previousFocusRef.current =
			document.activeElement instanceof HTMLElement
				? document.activeElement
				: null;

		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";

		const focusTimer = window.setTimeout(() => {
			closeButtonRef.current?.focus();
		}, 0);

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.preventDefault();
				onClose();
				return;
			}
			if (event.key !== "Tab" || !dialogRef.current) return;
			const focusables = Array.from(
				dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
			).filter((element) => !element.hasAttribute("disabled"));
			if (!focusables.length) return;
			const first = focusables[0];
			const last = focusables[focusables.length - 1];
			if (!first || !last) return;
			const active = document.activeElement;
			if (event.shiftKey) {
				if (active === first || !dialogRef.current.contains(active)) {
					event.preventDefault();
					last.focus();
				}
			} else if (active === last || !dialogRef.current.contains(active)) {
				event.preventDefault();
				first.focus();
			}
		};

		document.addEventListener("keydown", onKeyDown);

		return () => {
			window.clearTimeout(focusTimer);
			document.removeEventListener("keydown", onKeyDown);
			document.body.style.overflow = previousOverflow;
			const trigger = previousFocusRef.current;
			previousFocusRef.current = null;
			if (trigger?.isConnected) {
				trigger.focus();
			}
		};
	}, [open, onClose]);

	if (!open || !mounted) return null;

	return createPortal(
		// biome-ignore lint/a11y/useKeyWithClickEvents: Escape key dismissal is handled by the document keydown listener.
		// biome-ignore lint/a11y/noStaticElementInteractions: Backdrop clicks dismiss the modal dialog.
		<div
			data-modal=""
			onClick={(event) => {
				if (event.target === event.currentTarget) onClose();
			}}
			className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6 print:hidden"
		>
			<div
				ref={dialogRef}
				role="dialog"
				aria-modal="true"
				aria-labelledby={titleId}
				className="flex h-[min(90dvh,56rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl"
			>
				<div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-5">
					<h2
						id={titleId}
						className="text-base font-semibold tracking-tight text-foreground"
					>
						Resume preview
					</h2>
					<div className="flex flex-wrap items-center gap-2">
						<a
							href={resumeUrl}
							download="Cooper-resume.pdf"
							className={cn(
								buttonVariants({ variant: "outline", size: "sm" }),
								"min-h-9 gap-1.5",
							)}
						>
							<Download aria-hidden="true" className="size-4" />
							Download PDF
						</a>
						<a
							href={resumeUrl}
							target="_blank"
							rel="noopener noreferrer"
							className={cn(
								buttonVariants({ variant: "outline", size: "sm" }),
								"min-h-9 gap-1.5",
							)}
						>
							<ExternalLink aria-hidden="true" className="size-4" />
							Open in new tab
							<span className="sr-only"> (opens in a new tab)</span>
						</a>
						<Button
							ref={closeButtonRef}
							type="button"
							variant="ghost"
							size="icon-sm"
							onClick={onClose}
							aria-label="Close resume preview"
							className="size-9"
						>
							<X aria-hidden="true" className="size-4" />
						</Button>
					</div>
				</div>
				<div className="relative flex min-h-0 flex-1 bg-muted">
					{useNativeIframe ? (
						<iframe
							src={resumeUrl}
							title="Cooper's resume"
							className="h-full w-full flex-1 border-0 bg-white"
						/>
					) : (
						<Suspense
							fallback={
								<div
									role="status"
									aria-label="Loading resume preview"
									className="flex flex-1 items-center justify-center p-5"
								>
									<span className="sr-only">Loading resume preview…</span>
									<div className="aspect-[8.5/11] w-full max-w-2xl animate-pulse rounded-lg border border-border bg-card/80 motion-reduce:animate-none" />
								</div>
							}
						>
							<PdfCanvasViewer resumeUrl={resumeUrl} />
						</Suspense>
					)}
				</div>
			</div>
		</div>,
		document.body,
	);
}
