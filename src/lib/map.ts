// Pure helpers that turn a trip's stops into what the map layers draw. No map library imports.
import { MAP_MIN_BOUNDS_SPAN_DEG } from "./constants";
import type { LngLat, Stop, StopKind } from "./domain";

/** A south-west and north-east corner, [[west, south], [east, north]]; the shape fitBounds accepts. */
export type MapBounds = [LngLat, LngLat];

/** One marker on the map, with the number drawn on it. */
export interface StopMarker {
	id: string;
	position: LngLat;
	sequence: number;
	/** The sequence number as a string. */
	label: string;
	/** Place name. */
	name: string;
	kind: StopKind;
	addedByMatching: boolean;
	/** Which side of the marker the place name goes: the side facing the centre of the stops, so it never runs off the map edge. */
	labelSide: LabelSide;
	/** Where the place name sits vertically. Close neighbours on the same side get "top" (below) and "bottom" (above) so their names don't overlap. */
	labelVertical: LabelVertical;
}

export type LabelSide = "left" | "right";
export type LabelVertical = "top" | "center" | "bottom";

/** Two markers closer than this share of the bounds' span (both axes) count as close for label placement. */
const CLOSE_SHARE = 0.1;

/** Copy of the stops ordered by sequence, then id. The input is not changed. */
function sortStops(stops: Stop[]): Stop[] {
	return [...stops].sort(
		(a, b) =>
			a.sequence - b.sequence || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
	);
}

/** Stop positions in order, for a PathLayer. Empty when there are fewer than 2 stops. */
export function routePath(stops: Stop[]): LngLat[] {
	if (stops.length < 2) return [];
	return sortStops(stops).map((s) => s.place.lngLat);
}

/** One marker per stop, in order. */
export function stopMarkers(stops: Stop[]): StopMarker[] {
	const sorted = sortStops(stops);
	const bounds = stopsBounds(stops);
	if (!bounds) return [];
	const [[west, south], [east, north]] = bounds;
	const midLng = (west + east) / 2;
	const spanLng = east - west;
	const spanLat = north - south;
	const sides = sorted.map((s): LabelSide =>
		s.place.lngLat[0] < midLng ? "right" : "left",
	);
	return sorted.map((s, i) => {
		const [lng, lat] = s.place.lngLat;
		let above = false;
		let below = false;
		sorted.forEach((o, j) => {
			if (j === i || sides[j] !== sides[i]) return;
			const dLng = Math.abs(o.place.lngLat[0] - lng) / spanLng;
			const dLat = (o.place.lngLat[1] - lat) / spanLat;
			if (dLng >= CLOSE_SHARE || Math.abs(dLat) >= CLOSE_SHARE) return;
			// Equal latitudes: the later stop takes the lower label.
			if (dLat > 0 || (dLat === 0 && j > i)) above = true;
			else below = true;
		});
		const labelVertical: LabelVertical =
			above && !below ? "top" : below && !above ? "bottom" : "center";
		return {
			id: s.id,
			position: s.place.lngLat,
			sequence: s.sequence,
			label: String(s.sequence),
			name: s.place.name,
			kind: s.kind,
			addedByMatching: s.addedByMatching,
			labelSide: sides[i],
			labelVertical,
		};
	});
}

/** Box around every stop, widened around its centre to the minimum span. Null when there are no stops. */
export function stopsBounds(stops: Stop[]): MapBounds | null {
	if (stops.length === 0) return null;
	let west = Infinity;
	let south = Infinity;
	let east = -Infinity;
	let north = -Infinity;
	for (const { place } of stops) {
		const [lng, lat] = place.lngLat;
		west = Math.min(west, lng);
		east = Math.max(east, lng);
		south = Math.min(south, lat);
		north = Math.max(north, lat);
	}
	const half = MAP_MIN_BOUNDS_SPAN_DEG / 2;
	if (east - west < MAP_MIN_BOUNDS_SPAN_DEG) {
		const mid = (west + east) / 2;
		west = mid - half;
		east = mid + half;
	}
	if (north - south < MAP_MIN_BOUNDS_SPAN_DEG) {
		const mid = (south + north) / 2;
		south = mid - half;
		north = mid + half;
	}
	return [
		[west, south],
		[east, north],
	];
}
