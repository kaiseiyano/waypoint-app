import { For, Show } from "solid-js";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import type { TripUpdate } from "@/lib/domain";
import { formatTimeJst } from "@/lib/format";
import { addedMinutesLabel, tripUpdateTitle } from "@/lib/view";

export function TripUpdateList(props: { updates: TripUpdate[] }) {
	return (
		<Show
			when={props.updates.length > 0}
			fallback={<EmptyState title="No changes to your trip yet." />}
		>
			<ol class="flex flex-col divide-y border">
				<For each={props.updates}>
					{(update) => (
						<li class="flex flex-col gap-2 p-3">
							<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
								<span class="min-w-0 flex-1 font-medium">
									{tripUpdateTitle(update)}
								</span>
								<Badge variant="added">
									{addedMinutesLabel(update.addedMinutes)}
								</Badge>
								<time datetime={update.at}>{formatTimeJst(update.at)}</time>
							</div>
							<ul class="flex flex-col gap-1 text-muted-foreground">
								<For each={update.stops}>
									{(stop) => (
										<li class="flex justify-between gap-3">
											<span>{stop.placeName}</span>
											<span>{addedMinutesLabel(stop.addedMinutes)}</span>
										</li>
									)}
								</For>
							</ul>
						</li>
					)}
				</For>
			</ol>
		</Show>
	);
}
