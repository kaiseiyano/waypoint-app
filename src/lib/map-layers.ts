// deck.gl layers for the driver's trip map. Nothing may import this statically:
// TripMap loads it with import() so @deck.gl/layers stays out of the entry chunk.
import type { Layer } from "@deck.gl/core";
import { PathLayer, ScatterplotLayer, TextLayer } from "@deck.gl/layers";
import {
	LABEL_COLOR,
	LABEL_HALO_COLOR,
	MARKER_NUMBER_COLOR,
	MARKER_OUTLINE_COLOR,
	ROUTE_CASING_COLOR,
	ROUTE_COLOR,
	stopMarkerColor,
} from "./map-colors";
import { routePath, stopMarkers, type StopMarker } from "./map";
import type { Stop } from "./domain";

// Styling values, all in pixels. Step 5 tunes these.
const ROUTE_WIDTH_PX = 4;
const ROUTE_CASING_EXTRA_PX = 4;
const MARKER_RADIUS_PX = 9;
const MARKER_OUTLINE_PX = 1.5;
const NUMBER_SIZE_PX = 11;
const LABEL_SIZE_PX = 12;
const LABEL_GAP_PX = 6;
const LABEL_HALO_PX = 3;

const FONT_FAMILY =
	'"Inter Variable", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", Meiryo, ui-sans-serif, system-ui, sans-serif';

const BASELINE = { top: "top", center: "center", bottom: "bottom" } as const;

/** Route line, numbered markers and place names for one trip. Fewer than 2 stops draw no route. */
export function buildTripLayers(stops: Stop[]): Layer[] {
	const path = routePath(stops);
	const routeData = path.length > 0 ? [{ path }] : [];
	const markers = stopMarkers(stops);
	const sideSign = (m: StopMarker) => (m.labelSide === "right" ? 1 : -1);

	return [
		new PathLayer({
			id: "route-casing",
			data: routeData,
			getPath: (d: { path: [number, number][] }) => d.path,
			getColor: ROUTE_CASING_COLOR,
			getWidth: ROUTE_WIDTH_PX + ROUTE_CASING_EXTRA_PX,
			widthUnits: "pixels",
			jointRounded: true,
			capRounded: true,
			pickable: false,
		}),
		new PathLayer({
			id: "route",
			data: routeData,
			getPath: (d: { path: [number, number][] }) => d.path,
			getColor: ROUTE_COLOR,
			getWidth: ROUTE_WIDTH_PX,
			widthUnits: "pixels",
			jointRounded: true,
			capRounded: true,
			pickable: false,
		}),
		new ScatterplotLayer<StopMarker>({
			id: "stops",
			data: markers,
			getPosition: (m) => m.position,
			getFillColor: (m) => stopMarkerColor(m),
			getLineColor: MARKER_OUTLINE_COLOR,
			getRadius: MARKER_RADIUS_PX,
			radiusUnits: "pixels",
			stroked: true,
			filled: true,
			getLineWidth: MARKER_OUTLINE_PX,
			lineWidthUnits: "pixels",
			pickable: false,
		}),
		new TextLayer<StopMarker>({
			id: "stop-numbers",
			data: markers,
			getPosition: (m) => m.position,
			getText: (m) => m.label,
			getColor: MARKER_NUMBER_COLOR,
			getSize: NUMBER_SIZE_PX,
			sizeUnits: "pixels",
			getTextAnchor: "middle",
			getAlignmentBaseline: "center",
			fontFamily: FONT_FAMILY,
			fontWeight: "bold",
			characterSet: "auto",
			pickable: false,
		}),
		new TextLayer<StopMarker>({
			id: "place-names",
			data: markers,
			getPosition: (m) => m.position,
			getText: (m) => m.name,
			getColor: LABEL_COLOR,
			getSize: LABEL_SIZE_PX,
			sizeUnits: "pixels",
			getTextAnchor: (m) => (m.labelSide === "right" ? "start" : "end"),
			getAlignmentBaseline: (m) => BASELINE[m.labelVertical],
			getPixelOffset: (m) => [
				sideSign(m) * (MARKER_RADIUS_PX + LABEL_GAP_PX),
				0,
			],
			fontFamily: FONT_FAMILY,
			fontWeight: 500,
			fontSettings: { sdf: true },
			outlineWidth: LABEL_HALO_PX,
			outlineColor: LABEL_HALO_COLOR,
			characterSet: "auto",
			pickable: false,
		}),
	];
}
