// Minimal fallbacks. Step 8 restyles these and adds an EmptyState.
import { Show } from "solid-js";
import { Button } from "@/components/ui/button";

export function LoadingState(props: { label?: string }) {
	return (
		<div role="status" class="px-4 py-12 text-muted-foreground">
			{props.label ?? "Loading…"}
		</div>
	);
}

export function ErrorState(props: { error: unknown; reset?: () => void }) {
	return (
		<div role="alert" class="flex flex-col gap-3 px-4 py-12">
			<h2 class="text-base font-medium">Something went wrong</h2>
			<Show when={props.error instanceof Error}>
				<p class="text-muted-foreground">{(props.error as Error).message}</p>
			</Show>
			<Show when={props.reset}>
				<div>
					<Button onClick={() => props.reset?.()}>Try again</Button>
				</div>
			</Show>
		</div>
	);
}

export function EmptyState(props: { title: string; description?: string }) {
	return (
		<div class="flex flex-col gap-1 px-4 py-8">
			<h2 class="text-base font-medium">{props.title}</h2>
			<Show when={props.description}>
				<p class="text-muted-foreground">{props.description}</p>
			</Show>
		</div>
	);
}
