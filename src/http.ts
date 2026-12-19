export const securityHeaders = {
	"referrer-policy": "strict-origin-when-cross-origin",
	"x-content-type-options": "nosniff",
	"x-frame-options": "DENY",
	"permissions-policy":
		"camera=(), geolocation=(), microphone=(), payment=(), usb=()",
} as const;

export function etagMatches(header: string | null, etag: string): boolean {
	if (!header || !etag) return false;
	const normalize = (value: string) => value.trim().replace(/^W\//i, "");
	const target = normalize(etag);
	return header.split(",").some((token) => {
		const candidate = token.trim();
		return candidate === "*" || normalize(candidate) === target;
	});
}
