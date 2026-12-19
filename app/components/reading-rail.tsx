"use client";

import { type ComponentProps, useEffect, useRef } from "react";
import { cn } from "../lib/utils";

function computeScrollProgress(): number {
	const target =
		document.querySelector("article") ??
		document.getElementById("main") ??
		document.documentElement;
	const viewport = window.innerHeight;
	const docMax = Math.max(
		0,
		document.documentElement.scrollHeight - viewport,
	);
	if (target === document.documentElement) {
		return docMax <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / docMax));
	}
	const rect = target.getBoundingClientRect();
	const start = rect.top + window.scrollY;
	const height = target.scrollHeight;
	if (height <= viewport) {
		return docMax <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / docMax));
	}
	const end = Math.max(start + 1, start + height - viewport);
	const raw = (window.scrollY - start) / (end - start);
	return Math.min(1, Math.max(0, raw));
}

export function ReadingProgress({ className }: { className?: string }) {
	const barRef = useRef<HTMLDivElement | null>(null);
	const fillRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		let frame = 0;
		let lastPercent = -1;

		const update = () => {
			frame = 0;
			const progress = computeScrollProgress();
			const percent = Math.round(progress * 100);
			if (fillRef.current) {
				fillRef.current.style.transform = `scaleX(${progress})`;
			}
			if (barRef.current && percent !== lastPercent) {
				lastPercent = percent;
				barRef.current.setAttribute("aria-valuenow", String(percent));
			}
		};

		const schedule = () => {
			if (!frame) frame = requestAnimationFrame(update);
		};

		update();
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule, { passive: true });

		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
		};
	}, []);

	return (
		<div
			ref={barRef}
			data-reading-progress=""
			role="progressbar"
			aria-label="Reading progress"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={0}
			className={cn(
				"pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 bg-transparent print:hidden",
				className,
			)}
		>
			<div
				ref={fillRef}
				style={{ transform: "scaleX(0)" }}
				className="h-full w-full origin-left bg-foreground/60 transition-transform duration-100 ease-out motion-reduce:transition-none"
			/>
		</div>
	);
}

export function ReadingRail({
	className,
	showProgress = true,
	children,
	...props
}: ComponentProps<"div"> & { showProgress?: boolean }) {
	return (
		<>
			{showProgress ? <ReadingProgress /> : null}
			<div
				data-reading-rail
				className={cn(
					"min-w-0 self-start min-[801px]:sticky min-[801px]:top-[var(--anchor-offset)] min-[801px]:max-h-[calc(100dvh-var(--anchor-offset)-1.5rem)] min-[801px]:overflow-y-auto min-[801px]:scroll-py-2 min-[801px]:p-1.5 min-[801px]:[scrollbar-width:thin] print:hidden",
					className,
				)}
				{...props}
			>
				{children}
			</div>
		</>
	);
}
