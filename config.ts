import type { SiteConfig } from "./src/config-types";

export type {
	ImageSource,
	Project,
	SiteConfig,
	SocialLink,
	Specification,
	SpecificationGroup,
	Tool,
} from "./src/config-types";

const chatGptIcon = {
	url: "https://images.ctfassets.net/j22is2dtoxu1/lbas_img_cRbCKaPW8GaP5T1rYjX-G58CKlueHTeWOki46q8KSnE/209767a24aba5afae73781e7133a21ea/lbas_img_cRbCKaPW8GaP5T1rYjX-G58CKlueHTeWOki46q8KSnE.png?fm=webp&q=80&w=134",
};

const config = {
	site: {
		title: "Cooper - Software Developer",
		description:
			"Backend focused software developer building reliable tools, systems, and communities.",
		url: "https://sortasly.com",
		favicon: { url: "/favicon.ico" },
		socialImage: {
			url: "/public/img/opengraph.png?v=trace",
			alt: "Cooper, Backend Software Developer at sortasly.com",
			width: 1200,
			height: 630,
			type: "image/png",
		},
	},
	profile: {
		name: "Cooper",
		formerHandle: "lilsnibbi",
		avatar: { url: "https://avatars.githubusercontent.com/u/171694472?v=4" },
		role: "Hobby Software Developer",
		location: "Australia",
		timeZone: "Australia/Sydney",
		pronouns: "He/Him",
		age: "20",
		bio: "I build dependable software, useful developer tools, and the occasional questionable side project.",
		socials: {
			title: "Find me online",
			links: [
				{
					platform: "GitHub",
					url: "https://github.com/sortasly",
					icon: { url: "" },
				},
				{
					platform: "Discord",
					url: "https://discord.gg/snibbi",
					icon: {
						url: "https://storage.rainbrand.com/storage/v1/object/public/public-assets/brand-guidelines/discord/discord-icon-3.svg",
					},
				},
				{
					platform: "Twitch",
					url: "https://www.twitch.tv/sortasly_",
					icon: {
						url: "https://assets.twitch.tv/assets/favicon-32-5c61aa63605bca4f740d.png",
					},
					profileOnly: true,
				},
				{
					platform: "Reddit",
					url: "https://www.reddit.com/user/sortasly/",
					icon: {
						url: "https://www.redditstatic.com/shreddit/assets/favicon/128x128.png",
					},
					profileOnly: true,
				},
				{
					platform: "Instagram",
					url: "https://www.instagram.com/sortasly/",
					icon: {
						url: "https://upload.wikimedia.org/wikipedia/commons/2/21/Instagram_Glyph_Gradient_RGB_logo.svg",
					},
					profileOnly: true,
				},
				{
					platform: "Steam",
					url: "https://steamcommunity.com/id/sortasly",
					icon: {
						url: "https://upload.wikimedia.org/wikipedia/commons/8/83/Steam_icon_logo.svg",
					},
					profileOnly: true,
				},
				{
					platform: "Spotify",
					url: "https://open.spotify.com/user/mirrage0",
					icon: {
						url: "https://storage.googleapis.com/pr-newsroom-wp/1/2023/05/Spotify_Primary_Logo_RGB_Green.png",
					},
					profileOnly: true,
				},
				{
					platform: "Xbox",
					url: "https://play.xbox.com/user/sortasly6742",
					icon: {
						url: "https://upload.wikimedia.org/wikipedia/commons/8/84/Xbox_logo_2012_cropped.svg",
					},
					profileOnly: true,
				},
				{
					platform: "Roblox",
					url: "https://www.roblox.com/users/3373171589/profile",
					icon: {
						url: "https://upload.wikimedia.org/wikipedia/commons/f/f2/Roblox_%282025%29_%28App_Icon%29.svg",
					},
					profileOnly: true,
				},
				{
					platform: "Snapchat",
					url: "https://www.snapchat.com/add/lilsnibbi",
					icon: {
						url: "/public/img/tools/snapchat.svg",
					},
					profileOnly: true,
				},
				{
					platform: "X",
					url: "https://x.com/sortasly",
					icon: {
						url: "/public/img/tools/x.svg",
					},
					profileOnly: true,
				},
				{
					platform: "TikTok",
					url: "https://www.tiktok.com/@sortasly_",
					icon: {
						url: "https://upload.wikimedia.org/wikipedia/commons/a/a6/Tiktok_icon.svg",
					},
					profileOnly: true,
				},
				{
					platform: "ORCID",
					url: "https://orcid.org/0009-0000-5255-9939",
					icon: {
						url: "/public/img/tools/orcid.svg",
					},
					profileOnly: true,
				},
				{
					platform: "ChatGPT",
					url: "https://chatgpt.com/u/sortasly",
					icon: chatGptIcon,
					profileOnly: true,
				},
				{
					platform: "Last.fm",
					url: "https://www.last.fm/user/lilsnibbi",
					icon: {
						url: "/public/img/tools/lastfm.svg",
					},
					profileOnly: true,
				},
			],
		},
	},
	about: {
		title: "A little about me.",
		lead: "I like making complicated things feel simple.",
		description:
			"About Cooper, a software developer in Australia focused on backend infrastructure and developer tooling, previously known online as lilsnibbi.",
		paragraphs: [
			"I'm a software engineer who enjoys untangling complex problems and building things that make life easier. Most of my work lives in backend infrastructure and developer tooling, where reliability matters more than chasing every new trend.",
			"Away from the editor, I'm usually gaming or running a Discord community of more than 2000 people. Whether it's software or community work, the goal is the same: bring people together and keep improving the experience.",
		],
		experience: "~6 years",
	},
	projects: {
		sectionTag: "Work",
		title: "Selected projects.",
		subtitle:
			"A small selection of tools, experiments, and community projects.",
		list: [
			{
				slug: "bamu",
				title: "bamu",
				description:
					"The custom Discord bot behind my community, built for moderation, automation, and a bit of personality.",
				category: "Community tooling",
				banner: {
					url: "https://cdn.discordapp.com/banners/1125196330646638592/a_4918093124fe06507e4a14718493d41c.webp?size=1024",
					alt: "Snibbi Discord server banner.",
				},
				isFront: true,
				tags: ["TypeScript", "Bun", "Closed source"],
				year: "2026",
				status: "Community bot",
				demo: "https://snibbi.cc",
			},
			{
				slug: "keyzori",
				title: "Keyzori",
				description:
					"Open-source, self-hosted license management for software products. I'm rebuilding v2, which is still in development.",
				category: "Developer tools",
				banner: {
					url: "https://raw.githubusercontent.com/keyzori/Keyzori/main/.github/assets/banner.png",
					alt: "Keyzori project banner.",
				},
				isFront: true,
				tags: ["TypeScript", "Bun", "Open source"],
				year: "2026",
				status: "v2 in development",
				github: "https://github.com/keyzori/Keyzori",
				development: "https://github.com/keyzori/Keyzori/tree/v2",
			},
		],
	},
	notes: {
		title: "Notes from the workbench.",
		subtitle:
			"A place for development notes, small discoveries, and a closer look at the things I'm building.",
	},
	uses: {
		description:
			"The languages, tools, and setup behind the things I build. A little look at my everyday workbench.",
		languages: [
			{
				name: "JavaScript",
				description: "One of the languages I build with.",
				icon: {
					url: "https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/javascript/javascript-original.svg",
				},
			},
			{
				name: "TypeScript",
				description: "My go-to for backend systems and developer tools.",
				icon: {
					url: "https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/typescript/typescript-original.svg",
				},
			},
		],
		development: [
			{
				name: "Git",
				description:
					"Version control for my projects. Git logo by Jason Long, CC BY 3.0.",
				icon: {
					url: "https://git-scm.com/images/logos/downloads/Git-Icon-1788C.svg",
				},
			},
			{
				name: "Bun",
				description: "A runtime and toolkit for JavaScript and TypeScript.",
				icon: { url: "" },
			},
			{
				name: "Docker",
				description: "Containers for applications and services.",
				icon: {
					url: "https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/docker/docker-original.svg",
				},
			},
			{
				name: "PostgreSQL",
				description: "Relational data storage for the things I build.",
				icon: {
					url: "https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/postgresql/postgresql-original.svg",
				},
			},
			{
				name: "Redis",
				description: "An in-memory store for caching and other fast lookups.",
				icon: {
					url: "https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/redis/redis-original.svg",
				},
			},
			{
				name: "Drizzle ORM",
				description: "Type-safe database queries in TypeScript.",
				icon: { url: "https://orm.drizzle.team/favicon.ico" },
			},
			{
				name: "Elysia",
				description: "A TypeScript framework for building APIs with Bun.",
				icon: { url: "https://elysiajs.com/assets/elysia.svg" },
			},
			{
				name: "Next.js",
				description: "A React framework for building web apps.",
				icon: {
					url: "https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/nextjs/nextjs-original.svg",
				},
			},
			{
				name: "Tailwind CSS",
				description: "Utility classes for styling web interfaces.",
				icon: {
					url: "https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/tailwindcss/tailwindcss-original.svg",
				},
			},
		],
		infrastructure: [
			{
				name: "Railway",
				description: "Where I deploy and host my apps.",
				icon: { url: "https://railway.com/favicon-96x96.png" },
			},
			{
				name: "Cloudflare",
				description: "DNS and CDN for my sites.",
				icon: { url: "https://developers.cloudflare.com/favicon.png" },
			},
			{
				name: "Resend",
				description: "Email delivery for my apps and services.",
				icon: { url: "https://cdn.resend.com/brand/resend-icon-white.svg" },
			},
			{
				name: "Dedicated Server",
				description: "Bare-metal hosting for my services and experiments.",
				icon: { url: "" },
			},
			{
				name: "Dokploy",
				description: "Self-hosted deployment platform for apps and containers.",
				icon: {
					url: "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/dokploy.svg",
				},
			},
		],
		pc: [
			{
				title: "Laptop & specs",
				items: [
					{ label: "Laptop", value: "Acer Nitro V 15 (ANV15-51)" },
					{ label: "CPU", value: "Intel Core i7-13620H" },
					{ label: "GPU", value: "NVIDIA GeForce RTX 4060 Laptop GPU" },
					{ label: "Memory", value: "32 GB DDR5" },
				],
			},
			{
				title: "Keyboard & mouse",
				items: [
					{ label: "Keyboard", value: "Attack Shark X68 Max" },
					{ label: "Mouse", value: "Attack Shark X11 Ultra" },
				],
			},
			{
				title: "Audio",
				items: [{ label: "Headset", value: "RIG R8 (Xbox edition)" }],
			},
		],
		software: [
			{
				name: "VS Code",
				description: "My everyday code editor.",
				icon: {
					url: "https://code.visualstudio.com/assets/branding/code-stable.png",
				},
			},
			{
				name: "Tabby",
				description: "My daily terminal for local work and SSH.",
				icon: { url: "/public/img/tools/tabby.svg" },
			},
			{
				name: "GitHub",
				description: "Projects, source code, and open-source work.",
				icon: { url: "" },
			},
			{
				name: "Discord",
				description: "Community, conversations, and keeping in touch.",
				icon: {
					url: "https://storage.rainbrand.com/storage/v1/object/public/public-assets/brand-guidelines/discord/discord-icon-3.svg",
				},
			},
			{
				name: "ChatGPT",
				description: "An AI assistant for research, planning, and coding.",
				icon: chatGptIcon,
			},
			{
				name: "OpenCode",
				description: "A terminal-based coding agent.",
				icon: {
					url: "https://opencode.ai/brand/files/opencode-logo-light.svg",
				},
			},
			{
				name: "Google Antigravity",
				description: "An agentic coding workspace for working with Gemini.",
				icon: {
					url: "https://antigravity.google/assets/image/brand/antigravity-icon__full-color.svg",
				},
			},
			{
				name: "Gemini",
				description: "AI assistant for research, reasoning, and coding.",
				icon: {
					url: "https://upload.wikimedia.org/wikipedia/commons/1/1d/Google_Gemini_icon_2025.svg",
				},
			},
			{
				name: "T3 Code",
				description: "A fast coding workspace for working with AI agents.",
				icon: {
					url: "https://raw.githubusercontent.com/pingdotgg/t3code/main/assets/prod/logo.svg",
				},
			},
			{
				name: "CodeRabbit",
				description: "Automated AI code reviews on pull requests.",
				icon: { url: "/public/img/tools/coderabbit.svg" },
			},
			{
				name: "Renovate",
				description: "Automated dependency updates across repositories.",
				icon: {
					url: "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/renovate.svg",
				},
			},
		],
	},
	contact: {
		subtitle:
			"Have a project in mind, a question, or something you're building? I'd love to hear about it.",
		website: "https://snibbi.cc",
		discord: "sortasly",
		discordProfile: "https://discord.com/users/981755777754755122",
		community: {
			title: "A place to hang out.",
			description:
				"A friendly server for gaming, building, and hanging out. We're waiting to meet you!",
			members: "2000+ members",
		},
	},
	footer: {
		copyrightName: "Cooper",
	},
} satisfies SiteConfig;

export default config;
