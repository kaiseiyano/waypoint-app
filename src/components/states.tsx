import { Show } from "solid-js";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { apiErrorMessage } from "@/lib/view";

/** A calm spinner (still under reduced motion) and a label, centred in its region. */
export function LoadingState(props: { label?: string }) {
	return (
		<div
			role="status"
			class="flex items-center justify-center gap-3 px-4 py-10 text-sm text-muted-foreground"
		>
			<Spinner
				role="presentation"
				aria-hidden="true"
				class="size-5 motion-reduce:animate-none"
			/>
			<span>{props.label ?? "Loading…"}</span>
		</div>
	);
}

function AlertIcon() {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<circle cx="12" cy="12" r="10" />
			<line x1="12" x2="12" y1="8" y2="12" />
			<line x1="12" x2="12.01" y1="16" y2="16" />
		</svg>
	);
}

/**
 * Destructive-toned alert with the message in normal text; the retry button sits below.
 * An API error reads in plain words (see apiErrorMessage); any other Error shows its message.
 */
export function ErrorState(props: { error: unknown; reset?: () => void }) {
	const message = () =>
		props.error instanceof Error
			? apiErrorMessage(props.error, props.error.message)
			: "";
	return (
		<div class="mx-auto w-full max-w-xl px-4 py-6">
			<Alert variant="destructive" class="gap-y-1 px-4 py-3 text-sm">
				<AlertIcon />
				<AlertTitle class="text-sm font-semibold">
					Something went wrong
				</AlertTitle>
				<Show when={message()}>
					<AlertDescription class="text-sm text-foreground">
						{message()}
					</AlertDescription>
				</Show>
				<Show when={props.reset}>
					<div class="col-start-2 mt-2">
						<Button variant="outline" onClick={() => props.reset?.()}>
							Try again
						</Button>
					</div>
				</Show>
			</Alert>
		</div>
	);
}

/** Quiet, centred: no border or icon, so it never looks like an error or a placeholder. */
export function EmptyState(props: { title: string; description?: string }) {
	return (
		<div class="flex flex-col items-center gap-1 px-4 py-10 text-center">
			<h2 class="text-sm font-medium">{props.title}</h2>
			<Show when={props.description}>
				<p class="max-w-prose text-sm text-muted-foreground">
					{props.description}
				</p>
			</Show>
		</div>
	);
}
