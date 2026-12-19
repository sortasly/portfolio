import { ExternalLink, Globe, MessageCircle } from "lucide-react";
import { useRouteLoaderData } from "react-router";
import config from "../../config";
import { ContactForm } from "../components/contact-form";
import { LinkableHeading } from "../components/linkable-heading";
import { PageHeading } from "../components/page-heading";
import { PageMeta } from "../components/page-meta";
import { Badge } from "../components/ui/badge";
import { buttonVariants } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import type { rootLoader } from "../lib/content-context";
import { useLiveStatus } from "../lib/live-status.client";

const countFormat = new Intl.NumberFormat("en-US");

export default function Contact() {
	const siteKey =
		useRouteLoaderData<typeof rootLoader>("root")?.contactSiteKey ?? "";
	const liveStatus = useLiveStatus();
	const discord = liveStatus?.discord;
	const memberLabel =
		discord?.memberCount !== undefined
			? `${countFormat.format(discord.memberCount)} members`
			: config.contact.community.members;
	const onlineLabel =
		discord?.onlineCount !== null && discord?.onlineCount !== undefined
			? `${countFormat.format(discord.onlineCount)} online`
			: null;
	return (
		<div className="flex flex-col gap-12">
			<PageMeta
				title="Contact"
				description={config.contact.subtitle}
				path="/contact"
			/>
			<PageHeading
				eyebrow="Get in touch"
				title={
					<>
						Good things start
						<br />
						<span className="text-muted-foreground">with a hello.</span>
					</>
				}
				description={config.contact.subtitle}
			/>
			<div className="grid items-start gap-8 min-[801px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
				<ContactForm siteKey={siteKey} />
				<aside aria-label="Other ways to connect">
					<Card className="gap-0 py-0 shadow-none">
						<CardContent className="divide-y px-6 text-center min-[801px]:text-left">
							<section className="space-y-4 py-6" aria-labelledby="discord">
								<div className="space-y-2">
									<MessageCircle
										className="mx-auto size-5 text-muted-foreground min-[801px]:mx-0"
										aria-hidden="true"
									/>
									<LinkableHeading
										wrapperClassName="block"
										anchorId="discord"
										label="Find me on Discord"
										className="text-xl font-semibold tracking-tight"
									>
										Find me on Discord
									</LinkableHeading>
								</div>
								<a
									href={config.contact.discordProfile}
									target="_blank"
									rel="noopener noreferrer"
									aria-label={`Discord profile: @${config.contact.discord} (opens in a new tab)`}
									className={buttonVariants({
										variant: "outline",
										className: "min-h-11 max-w-full gap-2 px-4",
									})}
								>
									@{config.contact.discord}
									<ExternalLink className="size-4" aria-hidden="true" />
								</a>
							</section>
							<section className="space-y-4 py-6" aria-labelledby="community">
								<div className="space-y-2">
									<Globe
										className="mx-auto size-5 text-muted-foreground min-[801px]:mx-0"
										aria-hidden="true"
									/>
									<LinkableHeading
										wrapperClassName="block"
										anchorId="community"
										label={config.contact.community.title}
										className="text-xl font-semibold tracking-tight"
									>
										{config.contact.community.title}
									</LinkableHeading>
									<div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 min-[801px]:justify-start">
										<Badge variant="outline" className="tabular-nums">
											{memberLabel}
										</Badge>
										{onlineLabel ? (
											<Badge
												variant="secondary"
												className="gap-1.5 font-normal text-muted-foreground tabular-nums"
											>
												<span
													aria-hidden="true"
													className="size-1.5 rounded-full bg-foreground/70"
												/>
												{onlineLabel}
											</Badge>
										) : null}
									</div>
								</div>
								<p className="text-sm leading-relaxed text-muted-foreground">
									{config.contact.community.description}
								</p>
								<a
									href={config.contact.website}
									target="_blank"
									rel="noopener noreferrer"
									className={buttonVariants({
										variant: "outline",
										className: "min-h-11 max-w-full gap-2 px-4",
									})}
								>
									Visit server website
									<span className="sr-only"> (opens in a new tab)</span>
									<ExternalLink className="size-4" aria-hidden="true" />
								</a>
							</section>
						</CardContent>
					</Card>
				</aside>
			</div>
		</div>
	);
}
