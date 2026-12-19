import { readdir } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";

const SKIPPED_PREFIXES = ["img/og-concepts"];

function shouldSkip(posixRelativePath: string): boolean {
	return SKIPPED_PREFIXES.some(
		(prefix) =>
			posixRelativePath === prefix ||
			posixRelativePath.startsWith(`${prefix}/`),
	);
}

async function walkFiles(root: string, directory: string): Promise<string[]> {
	const entries = await readdir(directory, { withFileTypes: true });
	const files: string[] = [];
	for (const entry of entries) {
		const fullPath = join(directory, entry.name);
		const posixRel = relative(root, fullPath).split(sep).join("/");
		if (shouldSkip(posixRel)) continue;
		if (entry.isDirectory()) {
			files.push(...(await walkFiles(root, fullPath)));
		} else if (entry.isFile()) {
			files.push(fullPath);
		}
	}
	return files;
}

/**
 * Walks `publicDir` (skipping `img/og-concepts`), computes a short 8-char
 * SHA-256 hex digest for each file, and returns a map of web path to versioned
 * URL (e.g. `"/public/resume.pdf" -> "/public/resume.pdf?v=a1b2c3d4"`).
 */
export async function computePublicAssetHashes(
	publicDir = "./public",
): Promise<Record<string, string>> {
	const root = resolve(publicDir);
	const files = await walkFiles(root, root);
	const hashes: Record<string, string> = {};

	const entries = await Promise.all(
		files.map(async (fullPath) => {
			const bytes = await Bun.file(fullPath).arrayBuffer();
			const hash = new Bun.CryptoHasher("sha256")
				.update(bytes)
				.digest("hex")
				.slice(0, 8);
			const encodedPath = relative(root, fullPath)
				.split(sep)
				.map(encodeURIComponent)
				.join("/");
			const webPath = `/public/${encodedPath}`;
			return [webPath, `${webPath}?v=${hash}`] as const;
		}),
	);

	entries.sort(([a], [b]) => a.localeCompare(b));
	for (const [webPath, versionedUrl] of entries) {
		hashes[webPath] = versionedUrl;
	}
	return hashes;
}

/** Extracts the expected `?v=` hash for a `/public/...` web path, if present. */
export function getPublicAssetVersion(
	webPath: string,
	publicAssets?: Record<string, string>,
): string | null {
	const versioned = publicAssets?.[webPath];
	if (!versioned) return null;
	const queryIndex = versioned.indexOf("?v=");
	if (queryIndex < 0) return null;
	const value = versioned.slice(queryIndex + 3);
	return value || null;
}
