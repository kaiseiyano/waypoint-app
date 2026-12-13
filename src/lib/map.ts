// Pure helpers that turn a trip's stops into what the map layers draw. No map library imports.
import { MAP_MIN_BOUNDS_SPAN_DEG, MAP_TILES_HOST } from "./constants";
import type { LngLat } from "./domain";
import { isWaypointStop, type StopKind, type StopView } from "./schedule";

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
	/** A stop between the first and the last (see isWaypointStop). */
	waypoint: boolean;
	/** Which side of the marker the place name goes: the side facing the centre of the stops, so it never runs off the map edge. */
	labelSide: LabelSide;
	/** Where the place name sits vertically. Close neighbours on the same side get "top" (below) and "bottom" (above) so their names don't overlap. */
	labelVertical: LabelVertical;
	/** Screen-space shift [x, y] in pixels (y points down) that spreads markers whose centres would overlap at the fitted zoom. [0, 0] for a marker with no close neighbour. The layers draw the badge and its name this far from the true position. */
	pixelOffset: [number, number];
}

export type LabelSide = "left" | "right";
export type LabelVertical = "top" | "center" | "bottom";

/** Two markers closer than this share of the bounds' span (both axes) count as close for label placement. */
const CLOSE_SHARE = 0.1;

/** Two markers closer than this share of the bounds' span (distance across both axes) get pushed apart on screen. At the fitted zoom of T-112 this is about 30 px or less on a phone. */
const NUDGE_SHARE = 0.08;
/** How far a crowded marker moves away from each close neighbour, in pixels. Two badges 11 px apart (stops 2 and 3 on a phone) end up about 35 px apart, more than one badge wide. */
export const MARKER_NUDGE_PX = 12;

/** Copy of the stops ordered by sequence, then id. The input is not changed. */
function sortStops(stops: StopView[]): StopView[] {
	return [...stops].sort(
		(a, b) =>
			a.sequence - b.sequence || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
	);
}

/** Stop positions in order, for a PathLayer. Empty when there are fewer than 2 stops. */
export function routePath(stops: StopView[]): LngLat[] {
	if (stops.length < 2) return [];
	return sortStops(stops).map((s) => s.place.lngLat);
}

/** One marker per stop, in order. */
export function stopMarkers(stops: StopView[]): StopMarker[] {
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
		let ox = 0;
		let oy = 0;
		sorted.forEach((o, j) => {
			if (j === i) return;
			const dLng = o.place.lngLat[0] - lng;
			const dLat = o.place.lngLat[1] - lat;
			if (Math.hypot(dLng / spanLng, dLat / spanLat) >= NUDGE_SHARE) return;
			// Away from the neighbour in screen terms: east is +x, north is -y.
			let vx = -dLng * Math.cos((lat * Math.PI) / 180);
			let vy = dLat;
			const len = Math.hypot(vx, vy);
			if (len < 1e-9) {
				// Same place: the earlier stop goes up, the later one down.
				vx = 0;
				vy = j > i ? -1 : 1;
			} else {
				vx /= len;
				vy /= len;
			}
			ox += vx * MARKER_NUDGE_PX;
			oy += vy * MARKER_NUDGE_PX;
		});
		const mag = Math.hypot(ox, oy);
		if (mag > MARKER_NUDGE_PX) {
			ox = (ox / mag) * MARKER_NUDGE_PX;
			oy = (oy / mag) * MARKER_NUDGE_PX;
		}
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
			waypoint: isWaypointStop(s.kind),
			labelSide: sides[i],
			labelVertical,
			pixelOffset: [ox, oy],
		};
	});
}

/** Box around every stop, widened around its centre to the minimum span. Null when there are no stops. */
export function stopsBounds(stops: StopView[]): MapBounds | null {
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

/** One sentence for screen readers: "4 stops, Kanazawa depot to Niigata market, 2 on the way". */
export function routeSummary(stops: StopView[]): string {
	if (stops.length === 0) return "No stops.";
	const sorted = sortStops(stops);
	const count = `${sorted.length} ${sorted.length === 1 ? "stop" : "stops"}`;
	const first = sorted[0].place.name;
	const last = sorted[sorted.length - 1].place.name;
	const parts = [count, sorted.length > 1 ? `${first} to ${last}` : first];
	const onTheWay = sorted.filter((s) => isWaypointStop(s.kind)).length;
	if (onTheWay > 0) parts.push(`${onTheWay} on the way`);
	return `${parts.join(", ")}.`;
}

/** How browsers word a fetch that never reached the server (Chrome, Firefox, Safari, others). */
const NETWORK_FAILURE =
	/failed to fetch|networkerror|load failed|network request failed/i;

/**
 * True for a failed base-map fetch (tile, glyph or sprite). Expected when offline, so the
 * map shows its background and the route instead of reporting an error. Other errors from
 * the base-map source (a tile that won't decode, a missing worker) are real and must still
 * be reported, so this matches network failures only.
 */
export function isBaseMapFetchError(e: {
	sourceId?: string;
	error?: unknown;
}): boolean {
	const err = e.error as { url?: unknown; message?: unknown } | undefined;
	if (typeof err?.url === "string" && err.url.includes(MAP_TILES_HOST))
		return true;
	const message = typeof err?.message === "string" ? err.message : "";
	if (/glyph|sprite/i.test(message)) return true;
	return e.sourceId === "openmaptiles" && NETWORK_FAILURE.test(message);
}
