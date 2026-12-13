// deck.gl layers for the driver's trip map. Nothing may import this statically:
// TripMap loads it with import() so @deck.gl/layers stays out of the entry chunk.
import type { Layer } from "@deck.gl/core";
import { PathLayer, TextLayer } from "@deck.gl/layers";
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

// Styling values, all in pixels. Sized for a phone in a cab: a badge is about 30 px, names 16 px.
const ROUTE_WIDTH_PX = 5;
const ROUTE_CASING_EXTRA_PX = 4;
/** Stop number on its badge. */
const NUMBER_SIZE_PX = 18;
/** Badge padding [x, y] around the number; with an 18 px bold digit this makes a roughly 30 x 30 badge. */
const BADGE_PADDING_PX: [number, number] = [10, 4];
const BADGE_BORDER_PX = 2.5;
/** Half the badge width, used to start the name clear of the badge. */
const BADGE_HALF_PX = 15;
/** Radius that rounds the badge into a circle. Start and end are squares, so the shape differs as well as the colour. */
const BADGE_ROUND_RADIUS_PX = 16;
const LABEL_SIZE_PX = 16;
/** Names wrap at this many font sizes (about 120 px), so a long name takes two lines, not half the map. */
const LABEL_MAX_WIDTH_EM = 7.5;
const LABEL_GAP_PX = 5;
const LABEL_HALO_PX = 3;

const FONT_FAMILY =
	'"Inter Variable", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", Meiryo, ui-sans-serif, system-ui, sans-serif';

const BASELINE = { top: "top", center: "center", bottom: "bottom" } as const;

/** Numbered badge: a rounded box with the stop number on it, shifted by the marker's pixel offset. */
function badgeLayer(id: string, data: StopMarker[], radiusPx: number) {
	return new TextLayer<StopMarker>({
		id,
		data,
		getPosition: (m) => m.position,
		getText: (m) => m.label,
		getColor: MARKER_NUMBER_COLOR,
		getSize: NUMBER_SIZE_PX,
		sizeUnits: "pixels",
		getTextAnchor: "middle",
		getAlignmentBaseline: "center",
		getPixelOffset: (m) => m.pixelOffset,
		background: true,
		getBackgroundColor: (m) => stopMarkerColor(m),
		getBorderColor: MARKER_OUTLINE_COLOR,
		getBorderWidth: BADGE_BORDER_PX,
		backgroundBorderRadius: radiusPx,
		backgroundPadding: BADGE_PADDING_PX,
		fontFamily: FONT_FAMILY,
		fontWeight: "bold",
		characterSet: "auto",
		pickable: false,
	});
}

/** Added stops get a "+" before the name, so the added state is not colour alone. */
export function markerName(m: Pick<StopMarker, "name" | "addedByMatching">) {
	return m.addedByMatching ? `+ ${m.name}` : m.name;
}

/** Route line, numbered markers and place names for one trip. Fewer than 2 stops draw no route. */
export function buildTripLayers(stops: Stop[]): Layer[] {
	const path = routePath(stops);
	const routeData = path.length > 0 ? [{ path }] : [];
	const markers = stopMarkers(stops);
	const isEndpoint = (m: StopMarker) => m.kind === "start" || m.kind === "end";
	const round = markers.filter((m) => !isEndpoint(m) || m.addedByMatching);
	const endpoints = markers.filter((m) => isEndpoint(m) && !m.addedByMatching);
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
		badgeLayer("stop-badges", round, BADGE_ROUND_RADIUS_PX),
		badgeLayer("stop-endpoint-badges", endpoints, 0),
		new TextLayer<StopMarker>({
			id: "place-names",
			data: markers,
			getPosition: (m) => m.position,
			getText: markerName,
			getColor: LABEL_COLOR,
			getSize: LABEL_SIZE_PX,
			sizeUnits: "pixels",
			getTextAnchor: (m) => (m.labelSide === "right" ? "start" : "end"),
			getAlignmentBaseline: (m) => BASELINE[m.labelVertical],
			getPixelOffset: (m) => [
				m.pixelOffset[0] + sideSign(m) * (BADGE_HALF_PX + LABEL_GAP_PX),
				m.pixelOffset[1],
			],
			maxWidth: LABEL_MAX_WIDTH_EM,
			wordBreak: "break-word",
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
