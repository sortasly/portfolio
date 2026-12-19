import { useEffect, useMemo, useState } from "react";

export function LiveClock({
	timeZone,
	initialTime,
}: {
	timeZone: string;
	initialTime: string;
}) {
	const [now, setNow] = useState(initialTime);
	const formatter = useMemo(
		() =>
			new Intl.DateTimeFormat("en-AU", {
				timeZone,
				hour: "numeric",
				minute: "2-digit",
				hour12: true,
				timeZoneName: "short",
			}),
		[timeZone],
	);

	useEffect(() => {
		let timer: ReturnType<typeof setTimeout>;
		const update = () => {
			clearTimeout(timer);
			if (document.hidden) return;
			setNow(new Date().toISOString());
			timer = setTimeout(update, 60_000 - (Date.now() % 60_000) + 50);
		};
		update();
		document.addEventListener("visibilitychange", update);
		return () => {
			clearTimeout(timer);
			document.removeEventListener("visibilitychange", update);
		};
	}, []);

	const parts = formatter.formatToParts(new Date(now));
	const zone = parts.find(({ type }) => type === "timeZoneName")?.value;
	const time = parts
		.filter(({ type }) => type !== "timeZoneName")
		.map(({ value }) => value)
		.join("")
		.trim()
		.toUpperCase();

	return (
		<time
			dateTime={now}
			title={timeZone}
			suppressHydrationWarning
			className="inline-flex items-baseline gap-1.5 whitespace-nowrap tabular-nums"
		>
			<span className="font-medium">{time}</span>
			<span className="text-xs text-muted-foreground">{zone}</span>
		</time>
	);
}
