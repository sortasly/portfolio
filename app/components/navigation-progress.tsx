import { useEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";

type Phase = "idle" | "loading" | "finishing";

const SHOW_DELAY_MS = 100;
const TRICKLE_INTERVAL_MS = 250;
const FINISH_DURATION_MS = 220;

export function NavigationProgress({ active }: { active: boolean }) {
	const [phase, setPhase] = useState<Phase>("idle");
	const [progress, setProgress] = useState(0);
	const phaseRef = useRef<Phase>("idle");

	useEffect(() => {
		let showTimer: number | undefined;
		let trickleTimer: number | undefined;
		let finishTimer: number | undefined;

		if (active) {
			showTimer = window.setTimeout(() => {
				phaseRef.current = "loading";
				setPhase("loading");
				setProgress((current) => (current > 0.25 ? current : 0.25));
				trickleTimer = window.setInterval(() => {
					setProgress((current) => current + (0.9 - current) * 0.2);
				}, TRICKLE_INTERVAL_MS);
			}, SHOW_DELAY_MS);
		} else if (phaseRef.current === "loading") {
			phaseRef.current = "finishing";
			setPhase("finishing");
			setProgress(1);
			finishTimer = window.setTimeout(() => {
				phaseRef.current = "idle";
				setPhase("idle");
				setProgress(0);
			}, FINISH_DURATION_MS);
		}

		return () => {
			if (showTimer !== undefined) window.clearTimeout(showTimer);
			if (trickleTimer !== undefined) window.clearInterval(trickleTimer);
			if (finishTimer !== undefined) window.clearTimeout(finishTimer);
		};
	}, [active]);

	if (phase === "idle") return null;

	return (
		<>
			<div
				aria-hidden="true"
				data-navigation-progress={phase}
				className={cn(
					"pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden transition-opacity duration-200 motion-reduce:transition-none print:hidden",
					phase === "finishing" ? "opacity-0" : "opacity-100",
				)}
			>
				<div
					className="h-full w-full origin-left bg-foreground/85 shadow-[0_0_8px_rgb(255_255_255/0.35)] transition-transform duration-200 ease-out motion-reduce:transition-none"
					style={{ transform: `scaleX(${progress})` }}
				/>
			</div>
			{phase === "loading" ? (
				<span role="status" className="sr-only">
					Loading page…
				</span>
			) : null}
		</>
	);
}
