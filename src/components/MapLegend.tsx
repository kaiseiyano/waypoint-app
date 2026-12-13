import { For, Show } from "solid-js";
import type { Stop } from "@/lib/domain";

export interface MapLegendLabels {
	endpoints: string;
	planned: string;
	added: string;
	route: string;
}

const DEFAULT_LABELS: MapLegendLabels = {
	endpoints: "Start / end",
	planned: "Planned stop",
	added: "Added by matching",
	route: "Route",
};

type Item = {
	key: keyof MapLegendLabels;
	swatch: string;
	mark?: string;
};

// Same shapes as the map: square for start and end, round for stops, a "+" for added stops.
const ITEMS: Item[] = [
	{ key: "endpoints", swatch: "size-5 bg-map-stop-endpoint" },
	{ key: "planned", swatch: "size-5 rounded-full bg-map-stop-planned" },
	{
		key: "added",
		swatch: "size-5 rounded-full bg-map-stop-added",
		mark: "+",
	},
	{
		key: "route",
		swatch: "h-1.5 w-7 bg-map-route",
	},
];

/**
 * What the markers and line on the map mean. Each entry has a shape and text, never
 * colour alone. "Added by matching" shows only when this trip has such a stop.
 */
export function MapLegend(props: {
	stops: Stop[];
	labels?: Partial<MapLegendLabels>;
}) {
	const label = (key: keyof MapLegendLabels) =>
		props.labels?.[key] ?? DEFAULT_LABELS[key];
	const hasAdded = () => props.stops.some((s) => s.addedByMatching);
	return (
		<div
			role="group"
			aria-label="Map key"
			class="flex flex-wrap gap-x-5 gap-y-2 text-base text-foreground"
		>
			<For each={ITEMS}>
				{(item) => (
					<Show when={item.key !== "added" || hasAdded()}>
						<div class="flex min-w-0 items-center gap-2">
							<span
								aria-hidden="true"
								class={[
									"flex shrink-0 items-center justify-center text-sm leading-none font-bold text-white",
									item.swatch,
								]}
							>
								{item.mark}
							</span>
							<span>{label(item.key)}</span>
						</div>
					</Show>
				)}
			</For>
		</div>
	);
}
