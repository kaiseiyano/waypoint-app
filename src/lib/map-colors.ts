// Map colours for the deck.gl layers. deck.gl can't read CSS variables, so they live here as RGBA.
// The map stays light in both themes (GSI pale tiles), so there are no dark variants.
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
/** Plain map background used with no network; close to the GSI pale land colour. */
export const MAP_BACKGROUND_COLOR: Rgba = [238, 240, 243, 255];
/** Same colour as MAP_BACKGROUND_COLOR, for MapLibre's background layer. */
export const MAP_BACKGROUND_CSS = "rgb(238, 240, 243)";

/** Marker fill. Added by matching wins over the stop kind. */
export function stopMarkerColor(
	marker: Pick<StopMarker, "kind" | "addedByMatching">,
): Rgba {
	if (marker.addedByMatching) return STOP_ADDED_COLOR;
	if (marker.kind === "start" || marker.kind === "end")
		return STOP_ENDPOINT_COLOR;
	return STOP_PLANNED_COLOR;
}
