// Map colours for the deck.gl layers. deck.gl can't read CSS variables, so they live here as RGBA.
// The map stays light in both themes (neutral OpenFreeMap-based style, see map-style.ts), so there are no dark variants.
import type { StopMarker } from "./map";

/** Red, green, blue, alpha; each an integer 0-255. */
export type Rgba = [number, number, number, number];

/** Route line: dark neutral grey, darker than the planned stops so the two read apart. Equals `--map-route` in src/App.css. */
export const ROUTE_COLOR: Rgba = [63, 63, 70, 255];
/** Outline under the route line so it stays visible over white roads and grey land. */
export const ROUTE_CASING_COLOR: Rgba = [255, 255, 255, 255];
/** Planned stop fill: mid neutral grey that recedes, so added stops are the only coloured markers. Equals `--map-stop-planned` in src/App.css. */
export const STOP_PLANNED_COLOR: Rgba = [107, 114, 128, 255];
/**
 * Stop added by matching: dark blue, darker than the planned grey and the only coloured marker.
 * Equals `--added-foreground` (light theme, oklch(0.38 0.14 255)) in src/App.css, and `--map-stop-added`.
 * The oklch value is just outside sRGB (red -15); this is it clipped to red 0, which is what browsers draw.
 */
export const STOP_ADDED_COLOR: Rgba = [0, 63, 138, 255];
/** Start and end of the trip: near-black slate. Equals `--map-stop-endpoint` in src/App.css. */
export const STOP_ENDPOINT_COLOR: Rgba = [31, 41, 55, 255];
/** Ring around every marker. */
export const MARKER_OUTLINE_COLOR: Rgba = [255, 255, 255, 255];
/** The stop number drawn on a marker. */
export const MARKER_NUMBER_COLOR: Rgba = [255, 255, 255, 255];
/** Place-name text. */
export const LABEL_COLOR: Rgba = [31, 41, 55, 255];
/** Halo around place-name text, so it reads over roads and water. */
export const LABEL_HALO_COLOR: Rgba = [255, 255, 255, 255];
/** Land: near-white neutral. Also the plain background used with no network. */
export const MAP_BACKGROUND_COLOR: Rgba = [246, 246, 247, 255];
/** Same colour as MAP_BACKGROUND_COLOR, for MapLibre's background layer. */
export const MAP_BACKGROUND_CSS = "rgb(246, 246, 247)";
/** Water on the base map: muted blue-grey. */
export const MAP_WATER_COLOR: Rgba = [203, 213, 222, 255];
/** Road fill on the base map: white. */
export const MAP_ROAD_COLOR: Rgba = [255, 255, 255, 255];
/** Thin casing round roads, so white roads still show on near-white land. */
export const MAP_ROAD_CASING_COLOR: Rgba = [221, 223, 227, 255];
/** Base-map place-name text: a touch darker than `--muted-foreground` (about #737373) so it keeps 4.5:1 on the land colour. */
export const MAP_TEXT_COLOR: Rgba = [110, 110, 110, 255];

/** Marker fill. Added by matching wins over the stop kind. */
export function stopMarkerColor(
	marker: Pick<StopMarker, "kind" | "addedByMatching">,
): Rgba {
	if (marker.addedByMatching) return STOP_ADDED_COLOR;
	if (marker.kind === "start" || marker.kind === "end")
		return STOP_ENDPOINT_COLOR;
	return STOP_PLANNED_COLOR;
}
