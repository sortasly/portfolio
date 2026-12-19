"use client";

import { type RefObject, useEffect, useState } from "react";

const RESET_DELAY_MS = 1800;

export function MarkdownCodeCopy({
	containerRef,
	contentKey,
}: {
	containerRef: RefObject<HTMLElement | null>;
	contentKey?: string;
}) {
	const [announcement, setAnnouncement] = useState("");

	// biome-ignore lint/correctness/useExhaustiveDependencies: contentKey triggers re-enhancement when route markdown changes.
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;

		const blocks = Array.from(
			container.querySelectorAll<HTMLElement>("[data-code-block]"),
		);
		if (!blocks.length) return;

		const timers = new Set<number>();
		const cleanups: Array<() => void> = [];
		let announcementTimer: number | undefined;
		let active = true;

		const announce = (message: string) => {
			if (!active) return;
			setAnnouncement(message);
			if (announcementTimer !== undefined) {
				window.clearTimeout(announcementTimer);
			}
			announcementTimer = window.setTimeout(() => {
				if (active) setAnnouncement("");
			}, RESET_DELAY_MS);
		};

		for (const block of blocks) {
			if (block.querySelector("[data-code-header]")) continue;
			const pre = block.querySelector("pre");
			if (!pre) continue;

			const language = block.getAttribute("data-language")?.trim() ?? "";
			const showLanguage =
				language.length > 0 && language.toLowerCase() !== "text";

			const header = document.createElement("div");
			header.className = "code-block-header";
			header.setAttribute("data-code-header", "");

			if (showLanguage) {
				const langLabel = document.createElement("span");
				langLabel.className = "code-block-language";
				langLabel.textContent = language;
				header.appendChild(langLabel);
			}

			const button = document.createElement("button");
			button.type = "button";
			button.className = "code-copy-button";
			button.setAttribute("aria-label", "Copy code");
			button.textContent = "Copy";

			let buttonTimer: number | undefined;

			const scheduleReset = () => {
				if (buttonTimer !== undefined) {
					window.clearTimeout(buttonTimer);
					timers.delete(buttonTimer);
				}
				buttonTimer = window.setTimeout(() => {
					timers.delete(buttonTimer as number);
					buttonTimer = undefined;
					if (!active) return;
					delete button.dataset.copied;
					button.setAttribute("aria-label", "Copy code");
					button.textContent = "Copy";
				}, RESET_DELAY_MS);
				timers.add(buttonTimer);
			};

			const onClick = () => {
				const code = pre.querySelector("code");
				const text = code?.textContent ?? pre.textContent ?? "";
				const clipboard = navigator.clipboard;
				if (!clipboard?.writeText) {
					button.setAttribute("aria-label", "Copy failed");
					button.textContent = "Failed";
					announce("Unable to copy code");
					scheduleReset();
					return;
				}
				void clipboard.writeText(text).then(
					() => {
						if (!active) return;
						button.dataset.copied = "";
						button.setAttribute("aria-label", "Copied");
						button.textContent = "Copied";
						announce("Code copied to clipboard");
						scheduleReset();
					},
					() => {
						if (!active) return;
						delete button.dataset.copied;
						button.setAttribute("aria-label", "Copy failed");
						button.textContent = "Failed";
						announce("Unable to copy code");
						scheduleReset();
					},
				);
			};

			button.addEventListener("click", onClick);
			header.appendChild(button);
			block.insertBefore(header, pre);

			cleanups.push(() => {
				button.removeEventListener("click", onClick);
				header.remove();
			});
		}

		return () => {
			active = false;
			if (announcementTimer !== undefined) {
				window.clearTimeout(announcementTimer);
			}
			for (const timer of timers) {
				window.clearTimeout(timer);
			}
			timers.clear();
			for (const cleanup of cleanups) {
				cleanup();
			}
		};
	}, [containerRef, contentKey]);

	return (
		<span role="status" aria-live="polite" className="sr-only">
			{announcement}
		</span>
	);
}
