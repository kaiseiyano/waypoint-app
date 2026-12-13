// The built-in list of places a user can pick when a place isn't one of their warehouses:
// booking ends, warehouse locations and shift start places. The API takes any
// { name, lngLat }; there is no geocoding, so the app offers this fixed list.
import type { LngLat, Place } from "./domain";

export interface KnownPlace extends Place {
	/** Stable key for form values; never sent to the API. */
	key: string;
}

/** Hokuriku places, sorted by name. */
export const KNOWN_PLACES: readonly KnownPlace[] = [
	{
		key: "hakusan",
		name: "Hakusan base (Namerikawa)",
		lngLat: [137.341, 36.765],
	},
	{ key: "joetsu", name: "Joetsu", lngLat: [138.236, 37.148] },
	{ key: "kanazawa", name: "Kanazawa depot", lngLat: [136.656, 36.578] },
	{ key: "nagaoka", name: "Nagaoka", lngLat: [138.851, 37.446] },
	{ key: "niigata", name: "Niigata produce market", lngLat: [139.036, 37.916] },
	{ key: "takaoka", name: "Takaoka", lngLat: [137.026, 36.754] },
	{ key: "toyama", name: "Toyama city", lngLat: [137.211, 36.695] },
	{ key: "uozu", name: "Uozu", lngLat: [137.409, 36.827] },
];

export function knownPlaceByKey(key: string): KnownPlace | undefined {
	return KNOWN_PLACES.find((p) => p.key === key);
}

/** Coordinates closer than this, in degrees on both axes, are the same place (about 10 m). */
const SAME_POINT_DEG = 1e-4;

export function samePoint(a: LngLat, b: LngLat): boolean {
	return (
		Math.abs(a[0] - b[0]) < SAME_POINT_DEG &&
		Math.abs(a[1] - b[1]) < SAME_POINT_DEG
	);
}

/** The known place at the same coordinates, so an edit form can preselect a stored place. */
export function matchKnownPlace(
	place: Pick<Place, "lngLat">,
): KnownPlace | undefined {
	return KNOWN_PLACES.find((p) => samePoint(p.lngLat, place.lngLat));
}

/** The plain { name, lngLat } the API takes, without the key. */
export function toPlace(place: Place): Place {
	return { name: place.name, lngLat: [place.lngLat[0], place.lngLat[1]] };
}

/** Form value for a stored place that isn't in KNOWN_PLACES; the form keeps the place itself. */
export const STORED_PLACE = "stored";

/** The select value for a stored place: its known key, or STORED_PLACE. */
export function placeChoiceFor(place: Place): string {
	return matchKnownPlace(place)?.key ?? STORED_PLACE;
}

/**
 * The place a select value stands for, or null when it is empty or unknown. A stored place
 * at the chosen known place's coordinates keeps its own name.
 */
export function resolvePlaceChoice(
	value: string,
	stored?: Place,
): Place | null {
	if (value === STORED_PLACE) return stored ? toPlace(stored) : null;
	const known = knownPlaceByKey(value);
	if (!known) return null;
	return toPlace(
		stored && samePoint(stored.lngLat, known.lngLat) ? stored : known,
	);
}
