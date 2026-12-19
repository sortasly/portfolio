import { useEffect, useState } from "react";
import type { LiveStatus } from "../../src/live-status";

export type { LiveStatus } from "../../src/live-status";

let cachedStatus: LiveStatus | null = null;
let inFlight: Promise<LiveStatus | null> | null = null;

function fetchLiveStatus(): Promise<LiveStatus | null> {
	if (cachedStatus !== null) return Promise.resolve(cachedStatus);
	if (!inFlight) {
		inFlight = fetch("/api/live-status", {
			method: "GET",
			headers: { accept: "application/json" },
		})
			.then(async (response) => {
				if (!response.ok) return null;
				const data = (await response.json()) as LiveStatus;
				cachedStatus = data;
				return data;
			})
			.catch(() => null)
			.finally(() => {
				inFlight = null;
			});
	}
	return inFlight;
}

/**
 * Fetches `/api/live-status` strictly on the client so SSR always renders
 * `null` with zero hydration mismatch and route transitions reuse cached data.
 */
export function useLiveStatus(): LiveStatus | null {
	const [status, setStatus] = useState<LiveStatus | null>(() =>
		typeof window === "undefined" ? null : cachedStatus,
	);

	useEffect(() => {
		if (cachedStatus !== null) {
			setStatus(cachedStatus);
			return;
		}
		let active = true;
		void fetchLiveStatus().then((data) => {
			if (active && data !== null) setStatus(data);
		});
		return () => {
			active = false;
		};
	}, []);

	return status;
}
