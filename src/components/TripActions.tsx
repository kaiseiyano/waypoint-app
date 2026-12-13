import {
	action,
	createOptimistic,
	createSignal,
	Match,
	Show,
	Switch,
} from "solid-js";
import { FormError } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api";
import type { Trip, TripId } from "@/lib/domain";
import { formatTimeJst } from "@/lib/format";
import { cn } from "@/lib/utils";

const START_FAILED = "The trip didn't start. Please try again.";

/** "Start trip"; once the trip is en route, a red "En route since …" bar in its place. */
export function TripActions(props: {
	trip: Trip;
	/** Starts the trip; rejects with the reason on failure. */
	onStart: (tripId: TripId) => Promise<unknown>;
	class?: string;
}) {
	// Optimistic: a plain signal written before the action would stay held until it settles.
	const [pending, setPending] = createOptimistic(false);
	const [error, setError] = createSignal<string | null>(null);

	const run = action(function* (tripId: TripId) {
		setPending(true);
		setError(null);
		try {
			yield props.onStart(tripId);
		} catch (err) {
			setError(isApiError(err) ? err.message : START_FAILED);
		}
	});

	return (
		<section
			aria-labelledby="trip-actions"
			class={cn("flex flex-col gap-3", props.class)}
		>
			<h2 id="trip-actions" class="text-base font-medium">
				Trip actions
			</h2>
			<Switch>
				<Match when={props.trip.status === "en_route"}>
					{/* Same size as "Start trip", but not a button: there is nothing to press once the
					    trip is under way. */}
					<p class="flex h-12 w-full items-center justify-center gap-2 bg-trip-live text-base font-medium text-white">
						<span aria-hidden="true" class="size-2.5 rounded-full bg-white" />
						<Show when={props.trip.startedAt} fallback="En route">
							{(at) => (
								<>
									En route since{" "}
									<time datetime={at()}>{formatTimeJst(at())}</time>
								</>
							)}
						</Show>
					</p>
				</Match>
				<Match when={true}>
					<FormError message={error()} />
					<Button
						type="button"
						size="lg"
						class="h-12 w-full text-base"
						disabled={pending()}
						aria-busy={pending() ? "true" : undefined}
						onClick={() => {
							if (!pending()) void run(props.trip.id);
						}}
					>
						<Show when={pending()}>
							<Spinner class="size-4" aria-hidden="true" role="presentation" />
						</Show>
						{pending() ? "Starting…" : "Start trip"}
					</Button>
				</Match>
			</Switch>
		</section>
	);
}
