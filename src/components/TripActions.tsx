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

/** Start trip, until the trip is en route. */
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
					<p class="text-base">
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
