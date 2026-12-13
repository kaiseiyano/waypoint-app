import type { MapboxOverlay } from "@deck.gl/mapbox";
import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import { createSignal, onSettled, Show } from "solid-js";
import {
	GSI_ATTRIBUTION_HTML,
	GSI_PALE_TILE_URL,
	MAP_DEFAULT_CENTER,
	MAP_DEFAULT_ZOOM,
} from "@/lib/constants";
import { MAP_BACKGROUND_CSS } from "@/lib/map-colors";
import { cn } from "@/lib/utils";

const GSI_SOURCE_ID = "gsi-pale";

/** Flat background first so the map reads with no network, GSI pale tiles on top. */
export const MAP_STYLE: StyleSpecification = {
	version: 8,
	sources: {
		[GSI_SOURCE_ID]: {
			type: "raster",
			tiles: [GSI_PALE_TILE_URL],
			tileSize: 256,
			minzoom: 5,
			maxzoom: 18,
			attribution: GSI_ATTRIBUTION_HTML,
		},
	},
	layers: [
		{
			id: "background",
			type: "background",
			paint: { "background-color": MAP_BACKGROUND_CSS },
		},
		{ id: "gsi-pale", type: "raster", source: GSI_SOURCE_ID },
	],
};

type Status = "loading" | "ready" | "failed";

/** Base map only; the browser-only libraries are imported inside onSettled. */
export function TripMap(props: { class?: string }) {
	let container!: HTMLDivElement;
	const [status, setStatus] = createSignal<Status>("loading");

	onSettled(() => {
		let disposed = false;
		let map: MapLibreMap | undefined;
		let overlay: MapboxOverlay | undefined;

		void (async () => {
			try {
				const [maplibre, deck] = await Promise.all([
					import("maplibre-gl"),
					import("@deck.gl/mapbox"),
					import("maplibre-gl/dist/maplibre-gl.css"),
				]);
				if (disposed) return;
				const m = new maplibre.Map({
					container,
					style: MAP_STYLE,
					center: MAP_DEFAULT_CENTER,
					zoom: MAP_DEFAULT_ZOOM,
					bearing: 0,
					pitch: 0,
					dragRotate: false,
					pitchWithRotate: false,
					touchPitch: false,
				});
				map = m;
				m.touchZoomRotate.disableRotation();
				// Offline tile failures show the background; they are not errors.
				m.on("error", (e) => {
					const sourceId = (e as { sourceId?: string }).sourceId;
					if (sourceId === GSI_SOURCE_ID) return;
					console.warn("Map error", e.error);
				});
				overlay = new deck.MapboxOverlay({ layers: [] });
				m.addControl(overlay);
				setStatus("ready");
			} catch (err) {
				console.warn("Map unavailable", err);
				try {
					map?.remove();
				} catch {
					// ignore a half-built map
				}
				map = undefined;
				if (!disposed) setStatus("failed");
			}
		})();

		return () => {
			disposed = true;
			map?.remove();
			map = undefined;
		};
	});

	return (
		<div
			class={cn(
				"relative h-80 w-full overflow-hidden rounded-md border",
				props.class,
			)}
		>
			<div ref={container} class="absolute inset-0" />
			<Show when={status() !== "ready"}>
				<div
					role="status"
					class="absolute inset-0 flex items-center justify-center bg-muted px-4 text-center text-sm text-muted-foreground"
				>
					{status() === "failed"
						? "Map unavailable. Every stop is in the list below."
						: "Loading map…"}
				</div>
			</Show>
		</div>
	);
}
