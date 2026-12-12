import { For, Show } from "solid-js";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import type { Stop } from "@/lib/domain";
import { formatTimeJst } from "@/lib/format";

export function StopList(props: { stops: Stop[] }) {
	return (
		<Show
			when={props.stops.length > 0}
			fallback={<EmptyState title="No stops yet." />}
		>
			<ol class="flex flex-col divide-y border">
				<For each={props.stops}>
					{(stop) => (
						<li class="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
							<span class="font-medium">{stop.sequence}</span>
							<div class="flex min-w-0 flex-1 flex-col">
								<span class="font-medium">{stop.place.name}</span>
								<span class="text-muted-foreground">{stop.summary}</span>
							</div>
							<Show when={stop.addedByMatching}>
								<Badge variant="secondary">
									Added
									<Show when={stop.addedMinutes != null}>
										{" "}
										+{stop.addedMinutes} min
									</Show>
								</Badge>
							</Show>
							<time datetime={stop.arrivesAt}>
								{formatTimeJst(stop.arrivesAt)}
							</time>
						</li>
					)}
				</For>
			</ol>
		</Show>
	);
}
