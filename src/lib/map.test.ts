import { describe, expect, it } from "vitest";
import { MAP_MIN_BOUNDS_SPAN_DEG } from "./constants";
import { waypointSchedule } from "./api/fixtures";
import {
	isBaseMapFetchError,
	MARKER_NUDGE_PX,
	routePath,
	routeSummary,
	stopMarkers,
	stopsBounds,
} from "./map";
import { isWaypointStop, toTripView } from "./schedule";
import { fiveStops as t112, stopView as stop } from "@/test/stops";

describe("map", () => {
	it("orders T-112's scrambled stops by sequence", () => {
		const expected = [1, 2, 3, 4, 5];
		expect(stopMarkers(t112).map((m) => m.sequence)).toEqual(expected);
		expect(routePath(t112)).toEqual(
			[1, 2, 3, 4, 5].map(
				(n) => t112.find((s) => s.sequence === n)!.place.lngLat,
			),
		);
	});

	it("breaks sequence ties by id", () => {
		const stops = [stop("b", 1, [1, 1]), stop("a", 1, [2, 2])];
		expect(stopMarkers(stops).map((m) => m.id)).toEqual(["a", "b"]);
		expect(routePath(stops)).toEqual([
			[2, 2],
			[1, 1],
		]);
	});

	it("does not mutate the input", () => {
		const before = t112.map((s) => s.id);
		routePath(t112);
		stopMarkers(t112);
		stopsBounds(t112);
		expect(t112.map((s) => s.id)).toEqual(before);
	});

	it("draws no path for fewer than 2 stops", () => {
		expect(routePath([])).toEqual([]);
		expect(routePath([stop("a", 1, [1, 1])])).toEqual([]);
	});

	it("handles empty input", () => {
		expect(stopMarkers([])).toEqual([]);
		expect(stopsBounds([])).toBeNull();
	});

	it("bounds are the min and max lng and lat", () => {
		const lngs = t112.map((s) => s.place.lngLat[0]);
		const lats = t112.map((s) => s.place.lngLat[1]);
		expect(stopsBounds(t112)).toEqual([
			[Math.min(...lngs), Math.min(...lats)],
			[Math.max(...lngs), Math.max(...lats)],
		]);
		// Japan: lng ~136-139, lat ~36-38. Guards against swapped axes.
		const [[w, s], [e, n]] = stopsBounds(t112)!;
		expect(w).toBeGreaterThan(100);
		expect(e).toBeGreaterThan(w);
		expect(s).toBeLessThan(50);
		expect(n).toBeGreaterThan(s);
	});

	it("widens one stop to the minimum span around it", () => {
		const [[w, s], [e, n]] = stopsBounds([stop("a", 1, [137, 36])])!;
		expect(e - w).toBeCloseTo(MAP_MIN_BOUNDS_SPAN_DEG);
		expect(n - s).toBeCloseTo(MAP_MIN_BOUNDS_SPAN_DEG);
		expect((w + e) / 2).toBeCloseTo(137);
		expect((s + n) / 2).toBeCloseTo(36);
	});

	it("widens only the narrow axis", () => {
		const [[w, s], [e, n]] = stopsBounds([
			stop("a", 1, [137, 36]),
			stop("b", 2, [138, 36]),
		])!;
		expect([w, e]).toEqual([137, 138]);
		expect(n - s).toBeCloseTo(MAP_MIN_BOUNDS_SPAN_DEG);
	});

	it("fills marker fields", () => {
		const markers = stopMarkers(t112);
		const m = markers[1]!;
		expect(m).toMatchObject({
			id: "ST-112-2",
			position: [137.341, 36.765],
			sequence: 2,
			label: "2",
			name: "Hakusan base (Namerikawa)",
			kind: "handover",
			waypoint: true,
			labelSide: "right",
			labelVertical: "top",
		});
		expect(m.pixelOffset).toHaveLength(2);
		expect(markers[0]!.waypoint).toBe(false);
		expect(markers[4]!.waypoint).toBe(false);
	});

	it("puts each label on the side facing the centre of the stops", () => {
		const sides = stopMarkers(t112).map((m) => [m.name, m.labelSide]);
		expect(sides).toEqual([
			["Kanazawa depot", "right"],
			["Hakusan base (Namerikawa)", "right"],
			["Uozu", "right"],
			["Nagaoka", "left"],
			["Niigata produce market", "left"],
		]);
	});

	it("splits the labels of close markers on the same side above and below", () => {
		const v = stopMarkers(t112).map((m) => m.labelVertical);
		// Hakusan (2) is south of Uozu (3): Hakusan's name goes below, Uozu's above.
		expect(v).toEqual(["center", "top", "bottom", "center", "center"]);
	});

	it("labels a lone stop without throwing", () => {
		expect(stopMarkers([stop("a", 1, [137, 36])])).toHaveLength(1);
		expect(stopMarkers([])).toEqual([]);
	});

	it("pushes the close markers 2 and 3 apart, away from each other, and leaves the rest", () => {
		const m = stopMarkers(t112);
		// 3 (Uozu) is north-east of 2 (Hakusan): 2 moves south-west, 3 north-east.
		expect(m[1]!.pixelOffset[0]).toBeLessThan(0);
		expect(m[1]!.pixelOffset[1]).toBeGreaterThan(0);
		expect(m[2]!.pixelOffset[0]).toBeGreaterThan(0);
		expect(m[2]!.pixelOffset[1]).toBeLessThan(0);
		for (const i of [1, 2]) {
			expect(Math.hypot(...m[i]!.pixelOffset)).toBeCloseTo(MARKER_NUDGE_PX);
		}
		for (const i of [0, 3, 4]) expect(m[i]!.pixelOffset).toEqual([0, 0]);
	});

	it("separates markers at the same place vertically", () => {
		const m = stopMarkers([
			stop("a", 1, [137, 36]),
			stop("b", 2, [137, 36]),
			stop("c", 3, [139, 38]),
		]);
		expect(m[0]!.pixelOffset).toEqual([0, -MARKER_NUDGE_PX]);
		expect(m[1]!.pixelOffset).toEqual([0, MARKER_NUDGE_PX]);
	});

	it("summarises the route for screen readers", () => {
		expect(routeSummary(t112)).toBe(
			"5 stops, Kanazawa depot to Niigata produce market, 3 on the way.",
		);
		expect(routeSummary(t112.filter((s) => !isWaypointStop(s.kind)))).toBe(
			"2 stops, Kanazawa depot to Niigata produce market.",
		);
		expect(routeSummary([stop("a", 1, [1, 1], "start")])).toBe(
			"1 stop, Place a.",
		);
		expect(routeSummary([])).toBe("No stops.");
	});

	it("draws the spec's waypoint trip in driving order", () => {
		const stops = toTripView(waypointSchedule.trips[0]).stops;
		expect(routeSummary(stops)).toBe(
			"4 stops, Kanazawa depot to Niigata market, 2 on the way.",
		);
		expect(routePath(stops)).toEqual(
			waypointSchedule.trips[0].stops.map((s) => s.place.lngLat),
		);
		expect(stopMarkers(stops).map((m) => m.waypoint)).toEqual([
			false,
			true,
			true,
			false,
		]);
	});
});

describe("isBaseMapFetchError", () => {
	it("accepts network failures of the base map, its hosts and glyph or sprite failures", () => {
		for (const message of [
			"Failed to fetch",
			"NetworkError when attempting to fetch resource.",
			"Load failed",
		]) {
			expect(
				isBaseMapFetchError({
					sourceId: "openmaptiles",
					error: new TypeError(message),
				}),
			).toBe(true);
		}
		expect(
			isBaseMapFetchError({
				error: { url: "https://tiles.openfreemap.org/fonts/a/0-255.pbf" },
			}),
		).toBe(true);
		expect(
			isBaseMapFetchError({ error: new Error("Unable to load glyph range") }),
		).toBe(true);
	});

	it("rejects other errors", () => {
		expect(isBaseMapFetchError({ error: new Error("bad expression") })).toBe(
			false,
		);
		// A real fault in the base map source, e.g. tiles that can't be decoded, must still be reported.
		expect(
			isBaseMapFetchError({
				sourceId: "openmaptiles",
				error: new Error("Worker failed to load"),
			}),
		).toBe(false);
		expect(isBaseMapFetchError({ sourceId: "openmaptiles" })).toBe(false);
		expect(isBaseMapFetchError({ sourceId: "other" })).toBe(false);
		expect(isBaseMapFetchError({})).toBe(false);
	});
});
