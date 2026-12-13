import { For, Show } from "solid-js";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { formatDistanceKm, formatDuration, formatTimeJst } from "@/lib/format";
import { isWaypointStop, type StopView } from "@/lib/schedule";

/** The trip's stops in driving order: what to load or unload, when, and how far from the last stop. */
export function StopList(props: { stops: StopView[] }) {
	return (
		<Show
			when={props.stops.length > 0}
			fallback={<EmptyState title="No stops yet." />}
		>
			<ol class="flex flex-col divide-y border">
				<For each={props.stops}>
					{(stop) => (
						<li class="flex flex-col gap-1 p-3">
							<Show when={stop.incomingLeg}>
								{(leg) => (
									<p class="text-sm text-muted-foreground">
										{formatDistanceKm(leg().distanceMeters)} ·{" "}
										{formatDuration(leg().travelSeconds)} drive
									</p>
								)}
							</Show>
							<div class="flex flex-wrap items-start gap-x-3 gap-y-1">
								<span class="font-medium">{stop.sequence}</span>
								<div class="flex min-w-0 flex-1 flex-col">
									<span class="font-medium">{stop.place.name}</span>
									<ul class="text-muted-foreground">
										<For each={stop.actions}>
											{(action) => <li>{action.text}</li>}
										</For>
									</ul>
								</div>
								<Show when={isWaypointStop(stop.kind)}>
									<Badge variant="added">On the way</Badge>
								</Show>
								<span class="tabular-nums">
									<time datetime={stop.arrivesAt}>
										{formatTimeJst(stop.arrivesAt)}
									</time>
									–
									<time datetime={stop.departsAt}>
										{formatTimeJst(stop.departsAt)}
									</time>
								</span>
							</div>
						</li>
					)}
				</For>
			</ol>
		</Show>
	);
}
