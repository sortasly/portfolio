"use client";
import { LinkableHeading } from "./linkable-heading";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import {
	type FormEvent,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { acquireTurnstileScript } from "../lib/turnstile.client";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";

type ContactFormProps = {
	siteKey: string;
};

type WidgetSize = "compact" | "flexible";
type Feedback = { message: string; error: boolean };
type ContactDraft = { name: string; email: string; message: string };
type PendingRequest = {
	controller: AbortController;
	timer: ReturnType<typeof setTimeout>;
};

const MESSAGE_LIMIT = 3000;
const MESSAGE_WARN_THRESHOLD = 2700;
const DRAFT_STORAGE_KEY = "contact-form-draft-v1";
const countFormat = new Intl.NumberFormat("en-US");

const VERIFICATION_PROMPT = "Complete verification to send your message.";
const VERIFICATION_UNAVAILABLE =
	"Verification unavailable. Retry verification or contact me on Discord.";
const DELIVERY_UNCONFIRMED =
	"Delivery could not be confirmed. Please try Discord or try again later.";

function readDraft(): ContactDraft | null {
	try {
		const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
		if (!raw) return null;
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			return null;
		}
		const record = parsed as Record<string, unknown>;
		const name = typeof record.name === "string" ? record.name.slice(0, 80) : "";
		const email =
			typeof record.email === "string" ? record.email.slice(0, 254) : "";
		const message =
			typeof record.message === "string"
				? record.message.slice(0, MESSAGE_LIMIT)
				: "";
		if (!name && !email && !message) return null;
		return { name, email, message };
	} catch {
		return null;
	}
}

function writeDraft(draft: ContactDraft) {
	try {
		if (!draft.name && !draft.email && !draft.message) {
			window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
			return;
		}
		window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
	} catch {
		// Ignore storage quota or restricted-context errors.
	}
}

function clearStoredDraft() {
	try {
		window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
	} catch {
		// Ignore restricted-context errors.
	}
}

export function ContactForm(props: ContactFormProps) {
	const siteKey = props.siteKey.trim();
	// A changed sitekey must discard the old widget, token, and pending request.
	return <ContactFormContent key={siteKey} {...props} siteKey={siteKey} />;
}

function ContactFormContent({ siteKey }: ContactFormProps) {
	const id = useId();
	const mounted = useRef(false);
	const nameInputRef = useRef<HTMLInputElement | null>(null);
	const widget = useRef<TurnstileInstance | null>(null);
	const container = useRef<HTMLDivElement | null>(null);
	const request = useRef<PendingRequest | null>(null);
	const currentToken = useRef("");
	const spentToken = useRef("");
	const verifiedAt = useRef(0);
	const currentSize = useRef<WidgetSize | null>(null);
	const currentGeneration = useRef(0);
	const widgetLoaded = useRef(false);
	const verificationTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
		undefined,
	);
	const [token, setToken] = useState("");
	const [sending, setSending] = useState(false);
	const [nameValue, setNameValue] = useState("");
	const [emailValue, setEmailValue] = useState("");
	const [messageValue, setMessageValue] = useState("");
	const [draftRestored, setDraftRestored] = useState(false);
	const [feedback, setFeedback] = useState<Feedback>({
		message: "",
		error: false,
	});
	const [verification, setVerification] = useState({
		message: siteKey
			? "Loading verification."
			: "Messaging is temporarily unavailable. Please contact me on Discord.",
		retry: false,
	});
	const [scriptId, setScriptId] = useState<string | null>(null);
	const [scriptAttempt, setScriptAttempt] = useState(0);
	const [size, setSize] = useState<WidgetSize | null>(null);
	const [generation, setGeneration] = useState(0);

	const clearToken = useCallback(() => {
		currentToken.current = "";
		verifiedAt.current = 0;
		setToken("");
	}, []);

	const unavailable = useCallback(
		(message = VERIFICATION_UNAVAILABLE) => {
			if (!mounted.current) return;
			clearTimeout(verificationTimer.current);
			clearToken();
			setVerification({ message, retry: true });
		},
		[clearToken],
	);

	const watchVerification = useCallback(() => {
		clearTimeout(verificationTimer.current);
		verificationTimer.current = setTimeout(
			() =>
				unavailable(
					"Verification took too long. Retry verification or contact me on Discord.",
				),
			20_000,
		);
	}, [unavailable]);

	useEffect(() => {
		const saved = readDraft();
		if (!saved) return;
		setNameValue(saved.name);
		setEmailValue(saved.email);
		setMessageValue(saved.message);
		setDraftRestored(true);
	}, []);

	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			clearTimeout(verificationTimer.current);
			if (request.current) {
				clearTimeout(request.current.timer);
				request.current.controller.abort();
				request.current = null;
			}
			currentToken.current = "";
		};
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: A retry intentionally starts a fresh script subscription.
	useEffect(() => {
		if (!siteKey) return;
		let active = true;
		setScriptId(null);
		widgetLoaded.current = false;
		clearToken();
		setVerification({ message: "Loading verification.", retry: false });
		const script = acquireTurnstileScript();
		void script.ready.then(
			(loadedId) => {
				if (!active) return;
				setScriptId(loadedId);
				setVerification({ message: VERIFICATION_PROMPT, retry: false });
			},
			() => {
				if (active) unavailable();
			},
		);
		return () => {
			active = false;
			script.release();
		};
	}, [siteKey, scriptAttempt, clearToken, unavailable]);

	useEffect(() => {
		const element = container.current;
		if (!element) return;
		const measure = () => {
			const nextSize = element.clientWidth < 300 ? "compact" : "flexible";
			if (nextSize === currentSize.current) return;
			currentSize.current = nextSize;
			currentGeneration.current++;
			widgetLoaded.current = false;
			clearToken();
			setSize(nextSize);
			setGeneration(currentGeneration.current);
		};
		measure();
		if (typeof ResizeObserver === "undefined") {
			window.addEventListener("resize", measure);
			return () => window.removeEventListener("resize", measure);
		}
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [clearToken]);

	useEffect(() => {
		if (
			!scriptId ||
			!size ||
			currentGeneration.current !== generation ||
			request.current ||
			currentToken.current
		)
			return;
		setVerification({ message: VERIFICATION_PROMPT, retry: false });
		watchVerification();
		return () => clearTimeout(verificationTimer.current);
	}, [scriptId, size, generation, watchVerification]);

	const resetVerification = () => {
		clearToken();
		setVerification({ message: VERIFICATION_PROMPT, retry: false });
		if (widgetLoaded.current && widget.current) {
			watchVerification();
			try {
				widget.current.reset();
				return;
			} catch {
				// Fall through to remount if the widget handle is stale.
			}
		}
		// Remount also retries render failures where there is no widget to reset.
		currentGeneration.current++;
		setGeneration(currentGeneration.current);
	};

	const isCurrentWidget = () =>
		mounted.current &&
		currentGeneration.current === generation &&
		!request.current;

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		// A ref closes the gap before React commits the disabled button.
		if (request.current) return;
		const form = event.currentTarget;
		const nameField = form.elements.namedItem("name") as HTMLInputElement;
		const emailField = form.elements.namedItem("email") as HTMLInputElement;
		const messageField = form.elements.namedItem(
			"message",
		) as HTMLTextAreaElement;
		for (const field of [nameField, emailField, messageField]) {
			field.value = field.value.trim();
			field.setCustomValidity("");
		}
		const name = nameField.value.trim();
		const email = emailField.value.trim();
		const message = messageField.value.trim();
		nameField.value = name;
		emailField.value = email;
		messageField.value = message;
		setNameValue(name);
		setEmailValue(email);
		setMessageValue(message);
		nameField.setCustomValidity(
			!name
				? "Please enter your name."
				: name.length > 80 ||
						Array.from(name).some((character) => {
							const code = character.charCodeAt(0);
							return code < 32 || (code >= 0x7f && code <= 0x9f);
						})
					? "Please enter a name of up to 80 characters without control characters."
					: "",
		);
		emailField.setCustomValidity(
			email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
				? "Please enter a valid email address of up to 254 characters."
				: "",
		);
		messageField.setCustomValidity(
			!message
				? "Please enter your message."
				: message.length > MESSAGE_LIMIT
					? "Please keep your message to 3,000 characters or fewer."
					: "",
		);
		if (!form.reportValidity()) {
			setFeedback({
				message: "Please check the highlighted fields.",
				error: true,
			});
			return;
		}
		if (!currentToken.current || Date.now() - verifiedAt.current >= 300_000) {
			unavailable("Please complete verification before sending your message.");
			return;
		}

		const submittedToken = currentToken.current;
		spentToken.current = submittedToken;
		clearToken();
		clearTimeout(verificationTimer.current);
		const controller = new AbortController();
		const pending: PendingRequest = {
			controller,
			timer: setTimeout(() => controller.abort(), 30_000),
		};
		request.current = pending;
		setSending(true);
		setFeedback({ message: "Sending your message.", error: false });

		try {
			const response = await fetch("/api/contact", {
				method: "POST",
				headers: { "content-type": "application/json" },
				signal: controller.signal,
				body: JSON.stringify({ name, email, message, token: submittedToken }),
			});
			const result: unknown = await response.json();
			if (!mounted.current || request.current !== pending) return;
			const body =
				result && typeof result === "object" && !Array.isArray(result)
					? (result as Record<string, unknown>)
					: null;
			const delivered = response.ok && body?.ok === true;
			setFeedback({
				message:
					typeof body?.message === "string" && body.message.trim()
						? body.message
						: delivered
							? "Message sent. Thanks for reaching out!"
							: "Unable to send. Please try Discord or try again later.",
				error: !delivered,
			});
			if (delivered) {
				form.reset();
				setNameValue("");
				setEmailValue("");
				setMessageValue("");
				setDraftRestored(false);
				clearStoredDraft();
			}
		} catch {
			if (mounted.current && request.current === pending)
				setFeedback({ message: DELIVERY_UNCONFIRMED, error: true });
		} finally {
			clearTimeout(pending.timer);
			if (mounted.current && request.current === pending) {
				request.current = null;
				setSending(false);
				// Siteverify tokens are single-use, including on failed deliveries.
				resetVerification();
			}
		}
	}

	const handleFieldChange = (
		field: keyof ContactDraft,
		value: string,
	) => {
		const nextDraft: ContactDraft = {
			name: nameValue,
			email: emailValue,
			message: messageValue,
			[field]: value,
		};
		if (field === "name") setNameValue(value);
		else if (field === "email") setEmailValue(value);
		else setMessageValue(value);
		writeDraft(nextDraft);
	};

	const handleClearDraft = () => {
		setNameValue("");
		setEmailValue("");
		setMessageValue("");
		setDraftRestored(false);
		clearStoredDraft();
		nameInputRef.current?.focus();
	};

	const nearLimit = messageValue.length >= MESSAGE_WARN_THRESHOLD;

	return (
		<section
			id="send-a-message"
			aria-labelledby={`${id}-title`}
			className="@container w-full min-w-0 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-8"
		>
			<header className="space-y-2 text-center">
				<LinkableHeading
					anchorId="send-a-message"
					label="Send a message"
					id={`${id}-title`}
					className="text-2xl font-semibold tracking-tight"
				>
					Send a message.
				</LinkableHeading>
				<p className="text-sm leading-relaxed text-muted-foreground">
					An idea, a question, or just a hello.
				</p>
			</header>
			<form
				action="/api/contact"
				method="post"
				noValidate
				onSubmit={submit}
				aria-labelledby={`${id}-title`}
				aria-describedby={`${id}-verification ${id}-status`}
				aria-busy={sending}
				className="mt-8 grid min-w-0 gap-6"
			>
				{draftRestored ? (
					<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
						<span role="status">Draft restored</span>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							disabled={sending}
							onClick={handleClearDraft}
							className="h-auto min-h-8 px-2.5 py-1 text-xs"
						>
							Clear draft
						</Button>
					</div>
				) : null}
				<div className="grid min-w-0 gap-5 @min-[28rem]:grid-cols-2">
					<div className="min-w-0 space-y-2">
						<Label htmlFor={`${id}-name`}>Your name</Label>
						<Input
							ref={nameInputRef}
							id={`${id}-name`}
							name="name"
							value={nameValue}
							autoComplete="name"
							placeholder="What should I call you?"
							maxLength={80}
							required
							readOnly={sending}
							onChange={(event) =>
								handleFieldChange("name", event.currentTarget.value)
							}
							onInput={(event) => event.currentTarget.setCustomValidity("")}
							className="h-12 min-w-0 bg-background text-base transition-none"
						/>
					</div>
					<div className="min-w-0 space-y-2">
						<Label htmlFor={`${id}-email`}>Email address</Label>
						<Input
							id={`${id}-email`}
							name="email"
							type="email"
							value={emailValue}
							autoComplete="email"
							inputMode="email"
							autoCapitalize="none"
							spellCheck={false}
							placeholder="you@example.com"
							pattern={String.raw`[^\s@]+@[^\s@]+\.[^\s@]+`}
							maxLength={254}
							required
							readOnly={sending}
							onChange={(event) =>
								handleFieldChange("email", event.currentTarget.value)
							}
							onInput={(event) => event.currentTarget.setCustomValidity("")}
							className="h-12 min-w-0 bg-background text-base transition-none"
						/>
					</div>
				</div>
				<div className="min-w-0 space-y-2">
					<Label htmlFor={`${id}-message`}>What's on your mind?</Label>
					<Textarea
						id={`${id}-message`}
						name="message"
						rows={6}
						value={messageValue}
						placeholder="Tell me a little about it…"
						maxLength={MESSAGE_LIMIT}
						required
						readOnly={sending}
						aria-describedby={`${id}-message-hint`}
						onChange={(event) =>
							handleFieldChange("message", event.currentTarget.value)
						}
						onInput={(event) => event.currentTarget.setCustomValidity("")}
						className="min-h-40 min-w-0 resize-y bg-background text-base transition-none"
					/>
					<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs leading-relaxed text-muted-foreground">
						<p id={`${id}-message-hint`}>
							Up to 3,000 characters. All fields are required.
						</p>
						<span
							data-char-count=""
							aria-live={nearLimit ? "polite" : "off"}
							aria-atomic="true"
							className={cn(
								"shrink-0 font-mono tabular-nums",
								nearLimit && "font-medium text-foreground",
							)}
						>
							{countFormat.format(messageValue.length)} / 3,000
						</span>
					</div>
				</div>
				<div className="grid min-w-0 justify-items-center gap-3">
					<div ref={container} className="flex min-w-0 w-full justify-center">
						{siteKey && scriptId && size ? (
							<Turnstile
								key={generation}
								ref={widget}
								id={`${id}-turnstile`}
								siteKey={siteKey}
								injectScript={false}
								scriptOptions={{ id: scriptId }}
								options={{
									action: "contact",
									theme: "dark",
									size,
									responseField: false,
									retry: "never",
									refreshExpired: "manual",
									refreshTimeout: "manual",
								}}
								onWidgetLoad={() => {
									if (
										mounted.current &&
										currentGeneration.current === generation
									)
										widgetLoaded.current = true;
								}}
								onSuccess={(value) => {
									if (!isCurrentWidget()) return;
									if (!value || value.length > 2048) {
										unavailable();
										return;
									}
									if (value === spentToken.current) return;
									clearTimeout(verificationTimer.current);
									currentToken.current = value;
									verifiedAt.current = Date.now();
									setToken(value);
									setVerification({
										message: "Verification complete. Ready to send.",
										retry: false,
									});
								}}
								onBeforeInteractive={() => {
									if (!isCurrentWidget()) return;
									clearTimeout(verificationTimer.current);
									setVerification({
										message: VERIFICATION_PROMPT,
										retry: false,
									});
								}}
								onExpire={() => {
									if (isCurrentWidget())
										unavailable(
											"Verification expired. Retry verification to continue.",
										);
								}}
								onTimeout={() => {
									if (isCurrentWidget())
										unavailable(
											"Verification timed out. Retry verification to continue.",
										);
								}}
								onError={() => {
									if (isCurrentWidget()) unavailable();
									return true;
								}}
								onUnsupported={() => {
									if (isCurrentWidget())
										unavailable(
											"Verification is not supported in this browser. Please try another browser or Discord.",
										);
								}}
							/>
						) : null}
					</div>
					<p
						id={`${id}-verification`}
						role="status"
						aria-live="polite"
						aria-atomic="true"
						className="text-center text-sm leading-relaxed text-muted-foreground"
					>
						{verification.message}
					</p>
					{siteKey && verification.retry ? (
						<Button
							type="button"
							variant="outline"
							disabled={sending}
							onClick={() => {
								if (request.current) return;
								if (scriptId) resetVerification();
								else setScriptAttempt((attempt) => attempt + 1);
							}}
							className="min-h-11 whitespace-normal transition-none"
						>
							Retry verification
						</Button>
					) : null}
				</div>
				<div className="flex justify-center">
					<Button
						type="submit"
						disabled={sending || !token || !siteKey}
						aria-describedby={`${id}-verification`}
						className="min-h-12 w-full px-7 transition-none sm:w-auto"
					>
						{sending ? "Sending…" : "Send message"}
					</Button>
				</div>
				<noscript>
					<p className="text-center text-sm text-muted-foreground">
						Please enable JavaScript to send a message, or use the Discord links
						on this page.
					</p>
				</noscript>
			</form>
			<p
				id={`${id}-status`}
				role="status"
				aria-live="polite"
				aria-atomic="true"
				className={`mt-4 min-h-6 text-center text-sm leading-relaxed wrap-anywhere ${
					feedback.error ? "text-destructive" : "text-foreground"
				}`}
			>
				{feedback.message}
			</p>
		</section>
	);
}
