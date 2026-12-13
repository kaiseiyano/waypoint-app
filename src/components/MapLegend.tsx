import { For, Show } from "solid-js";
import { isWaypointStop, type StopView } from "@/lib/schedule";

export interface MapLegendLabels {
	endpoints: string;
	waypoint: string;
	route: string;
}

const DEFAULT_LABELS: MapLegendLabels = {
	endpoints: "Start / end",
	waypoint: "Stop on the way",
	route: "Route",
};

type Item = {
	key: keyof MapLegendLabels;
	swatch: string;
};

// Same shapes as the map: square for start and end, round for the stops on the way.
const ITEMS: Item[] = [
	{ key: "endpoints", swatch: "size-5 bg-map-stop-endpoint" },
	{ key: "waypoint", swatch: "size-5 rounded-full bg-map-stop-waypoint" },
	{ key: "route", swatch: "h-1.5 w-7 bg-map-route" },
];

/**
 * What the markers and line on the map mean. Each entry has a shape and text, never
 * colour alone. "Stop on the way" shows only when this trip has such a stop.
 */
export function MapLegend(props: {
	stops: StopView[];
	labels?: Partial<MapLegendLabels>;
}) {
	const label = (key: keyof MapLegendLabels) =>
		props.labels?.[key] ?? DEFAULT_LABELS[key];
	const hasWaypoint = () => props.stops.some((s) => isWaypointStop(s.kind));
	return (
		<ul
			aria-label="Map key"
			class="flex flex-wrap gap-x-5 gap-y-2 text-base text-foreground"
		>
			<For each={ITEMS}>
				{(item) => (
					<Show when={item.key !== "waypoint" || hasWaypoint()}>
						<li class="flex min-w-0 items-center gap-2">
							<span aria-hidden="true" class={["shrink-0", item.swatch]} />
							<span>{label(item.key)}</span>
						</li>
					</Show>
				)}
			</For>
		</ul>
	);
}
