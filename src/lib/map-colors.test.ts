import { describe, expect, it } from "vitest";
import * as colors from "./map-colors";
import {
	LABEL_COLOR,
	LABEL_HALO_COLOR,
	MAP_BACKGROUND_COLOR,
	MAP_ROAD_CASING_COLOR,
	MAP_ROAD_COLOR,
	MAP_TEXT_COLOR,
	MAP_WATER_COLOR,
	MARKER_NUMBER_COLOR,
	ROUTE_COLOR,
	STOP_ADDED_COLOR,
	STOP_ENDPOINT_COLOR,
	STOP_PLANNED_COLOR,
	stopMarkerColor,
	type Rgba,
} from "./map-colors";
import type { StopKind } from "./domain";

const WHITE: Rgba = [255, 255, 255, 255];

function luminance([r, g, b]: Rgba): number {
	const [lr, lg, lb] = [r, g, b].map((v) => {
		const c = v / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** WCAG 2.1 contrast ratio. */
function contrast(a: Rgba, b: Rgba): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

const fills = [STOP_PLANNED_COLOR, STOP_ADDED_COLOR, STOP_ENDPOINT_COLOR];

describe("map colours", () => {
	it("are all 4 integers in 0-255", () => {
		const all = Object.values(colors).filter(Array.isArray) as number[][];
		expect(all.length).toBeGreaterThanOrEqual(10);
		for (const c of all) {
			expect(c).toHaveLength(4);
			for (const v of c) {
				expect(Number.isInteger(v)).toBe(true);
				expect(v).toBeGreaterThanOrEqual(0);
				expect(v).toBeLessThanOrEqual(255);
			}
		}
	});

	it("exports the background as the same CSS colour", () => {
		const [r, g, b] = MAP_BACKGROUND_COLOR;
		expect(colors.MAP_BACKGROUND_CSS).toBe(`rgb(${r}, ${g}, ${b})`);
	});
});

describe("stopMarkerColor", () => {
	const kinds: StopKind[] = ["start", "pickup", "handover", "dropoff", "end"];

	it("maps kind to a colour", () => {
		const color = (kind: StopKind) =>
			stopMarkerColor({ kind, addedByMatching: false });
		expect(color("start")).toBe(STOP_ENDPOINT_COLOR);
		expect(color("end")).toBe(STOP_ENDPOINT_COLOR);
		expect(color("pickup")).toBe(STOP_PLANNED_COLOR);
		expect(color("handover")).toBe(STOP_PLANNED_COLOR);
		expect(color("dropoff")).toBe(STOP_PLANNED_COLOR);
	});

	it("lets addedByMatching win over kind", () => {
		for (const kind of kinds) {
			expect(stopMarkerColor({ kind, addedByMatching: true })).toBe(
				STOP_ADDED_COLOR,
			);
		}
	});

	it("keeps the planned grey apart from the route and the endpoints", () => {
		expect(contrast(STOP_PLANNED_COLOR, ROUTE_COLOR)).toBeGreaterThan(2);
		expect(contrast(STOP_PLANNED_COLOR, STOP_ENDPOINT_COLOR)).toBeGreaterThan(
			2.5,
		);
	});

	it("keeps planned and added different in lightness", () => {
		expect(contrast(STOP_PLANNED_COLOR, STOP_ADDED_COLOR)).toBeGreaterThan(2);
	});
});

describe("contrast", () => {
	it("marker number on each marker fill is at least 4.5:1", () => {
		for (const fill of fills)
			expect(contrast(MARKER_NUMBER_COLOR, fill)).toBeGreaterThanOrEqual(4.5);
	});

	it("place-name text on its halo is at least 4.5:1", () => {
		expect(contrast(LABEL_COLOR, LABEL_HALO_COLOR)).toBeGreaterThanOrEqual(4.5);
	});

	it("route and marker fills are at least 3:1 against land, water, roads, road casing and white", () => {
		const bases = [
			MAP_BACKGROUND_COLOR,
			MAP_WATER_COLOR,
			MAP_ROAD_COLOR,
			MAP_ROAD_CASING_COLOR,
			WHITE,
		];
		for (const c of [ROUTE_COLOR, ...fills])
			for (const base of bases)
				expect(contrast(c, base)).toBeGreaterThanOrEqual(3);
	});

	it("base-map label text is at least 4.5:1 on land and on its white halo", () => {
		expect(
			contrast(MAP_TEXT_COLOR, MAP_BACKGROUND_COLOR),
		).toBeGreaterThanOrEqual(4.5);
		expect(contrast(MAP_TEXT_COLOR, WHITE)).toBeGreaterThanOrEqual(4.5);
	});
});
