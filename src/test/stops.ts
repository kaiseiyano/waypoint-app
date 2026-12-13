// Stop views for map and stop-list tests. The spec's trips are in
// `@/lib/api/fixtures`; this file adds a hand-made five-stop trip whose stops sit
// close together, so the label and nudge rules have something to do.
import type { StopKind, StopView } from "@/lib/schedule";

export function stopView(
	id: string,
	sequence: number,
	lngLat: [number, number],
	kind: StopKind = "pickup",
	name = `Place ${id}`,
): StopView {
	return {
		id,
		sequence,
		place: { name, lngLat },
		kind,
		arrivesAt: "2026-12-12T06:00:00Z",
		departsAt: "2026-12-12T06:10:00Z",
		actions: [],
		summary: "",
		palletsOnBoard: 0,
	};
}

/**
 * Five stops in scrambled order. Hakusan (2) and Uozu (3) sit close together: the
 * label and nudge rules exist for exactly that. Stops 2, 3 and 4 are on the way.
 */
export const fiveStops: StopView[] = [
	stopView("ST-112-5", 5, [139.036, 37.916], "end", "Niigata produce market"),
	stopView(
		"ST-112-2",
		2,
		[137.341, 36.765],
		"handover",
		"Hakusan base (Namerikawa)",
	),
	stopView("ST-112-4", 4, [138.851, 37.446], "dropoff", "Nagaoka"),
	stopView("ST-112-1", 1, [136.656, 36.578], "start", "Kanazawa depot"),
	stopView("ST-112-3", 3, [137.409, 36.827], "pickup", "Uozu"),
];
