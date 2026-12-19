import { useRouteLoaderData } from "react-router";
import config from "../../config";
import { resolvePublicAsset, type rootLoader } from "../lib/content-context";

export function PageMeta({
	title,
	description,
	path,
	noIndex = false,
	type = "website",
	publishedTime,
}: {
	title: string;
	description: string;
	path: string;
	noIndex?: boolean;
	type?: "website" | "article";
	publishedTime?: string;
}) {
	const rootData = useRouteLoaderData<typeof rootLoader>("root");
	const siteUrl = new URL(config.site.url);
	const safePath = `/${path.replace(/^\/+/, "")}`;
	const url = new URL(safePath, siteUrl).href;
	const image = config.site.socialImage;
	const resolvedImage = resolvePublicAsset(image.url, rootData?.publicAssets);
	const imageUrl = new URL(resolvedImage, siteUrl).href;
	const pageTitle = `${config.profile.name} | ${title}`;
	return (
		<>
			<title>{pageTitle}</title>
			<meta name="description" content={description} />
			<meta
				name="robots"
				content={noIndex ? "noindex, follow" : "index, follow"}
			/>
			<meta property="og:type" content={type} />
			<meta property="og:site_name" content={siteUrl.hostname} />
			<meta property="og:title" content={pageTitle} />
			<meta property="og:description" content={description} />
			<meta property="og:url" content={url} />
			{type === "article" && publishedTime ? (
				<meta property="article:published_time" content={publishedTime} />
			) : null}
			<meta property="og:image" content={imageUrl} />
			<meta property="og:image:type" content={image.type} />
			<meta property="og:image:width" content={String(image.width)} />
			<meta property="og:image:height" content={String(image.height)} />
			<meta property="og:image:alt" content={image.alt} />
			<meta name="twitter:card" content="summary_large_image" />
			<meta name="twitter:title" content={pageTitle} />
			<meta name="twitter:description" content={description} />
			<meta name="twitter:image" content={imageUrl} />
			<meta name="twitter:image:alt" content={image.alt} />
			{noIndex ? null : <link rel="canonical" href={url} />}
		</>
	);
}
