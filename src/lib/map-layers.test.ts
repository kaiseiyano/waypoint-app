import { describe, expect, it } from "vitest";
import { defaultFixtures } from "./api/fixtures";
import { buildTripLayers } from "./map-layers";
import { stopMarkerColor } from "./map-colors";
import { routePath } from "./map";

const t112 = defaultFixtures.stops.filter((s) => s.tripId === "T-112");

// Layer props are typed per layer; the test reads them loosely.
function byId(id: string): any {
	return buildTripLayers(t112).find((l) => l.id === id);
}

describe("buildTripLayers", () => {
	it("returns the layers in drawing order with stable ids", () => {
		expect(buildTripLayers(t112).map((l) => l.id)).toEqual([
			"route-casing",
			"route",
			"stop-badges",
			"stop-endpoint-badges",
			"place-names",
		]);
	});

	it("draws the route through routePath, casing wider", () => {
		for (const id of ["route-casing", "route"]) {
			expect(byId(id).props.data).toEqual([{ path: routePath(t112) }]);
		}
		expect(byId("route-casing").props.getWidth).toBeGreaterThan(
			byId("route").props.getWidth,
		);
	});

	it("draws every marker once on a badge filled with stopMarkerColor", () => {
		const round = byId("stop-badges").props;
		const ends = byId("stop-endpoint-badges").props;
		expect(round.data.map((m: any) => m.sequence)).toEqual([2, 3, 4]);
		expect(ends.data.map((m: any) => m.sequence)).toEqual([1, 5]);
		for (const p of [round, ends]) {
			expect(p.data.map(p.getBackgroundColor)).toEqual(
				p.data.map(stopMarkerColor),
			);
			expect(p.background).toBe(true);
			expect(p.characterSet).toBe("auto");
		}
		// Start and end are squares, the rest round: shape as well as colour.
		expect(ends.backgroundBorderRadius).toBe(0);
		expect(round.backgroundBorderRadius).toBeGreaterThan(0);
	});

	it("draws numbers and names with characterSet auto, and a plus before added names", () => {
		const badges = byId("stop-badges").props;
		const names = byId("place-names").props;
		expect(names.characterSet).toBe("auto");
		expect(badges.data.map(badges.getText)).toEqual(["2", "3", "4"]);
		expect(names.data.map(names.getText)).toEqual([
			"Kanazawa depot",
			"+ Hakusan base (Namerikawa)",
			"+ Uozu",
			"Nagaoka",
			"Niigata produce market",
		]);
		expect(names.fontSettings).toEqual({ sdf: true });
		expect(names.getSize).toBeGreaterThanOrEqual(16);
		expect(badges.getSize).toBeGreaterThanOrEqual(16);
		expect(names.maxWidth).toBeGreaterThan(0);
	});

	it("shifts badges and names by the marker's pixel offset", () => {
		const badges = byId("stop-badges").props;
		const names = byId("place-names").props;
		const [m2] = badges.data;
		expect(badges.getPixelOffset(m2)).toEqual(m2.pixelOffset);
		const [x, y] = names.getPixelOffset(m2);
		expect(x).toBeGreaterThan(m2.pixelOffset[0]);
		expect(y).toBe(m2.pixelOffset[1]);
	});

	it("puts names on the label side", () => {
		const names = byId("place-names").props;
		const anchors = names.data.map(names.getTextAnchor);
		expect(anchors).toEqual(["start", "start", "start", "end", "end"]);
	});

	it("is not pickable", () => {
		for (const l of buildTripLayers(t112)) expect(l.props.pickable).toBe(false);
	});

	it("handles no stops and one stop without a route", () => {
		expect(() => buildTripLayers([])).not.toThrow();
		expect(byIdOf([], "route").props.data).toEqual([]);
		const one = buildTripLayers(t112.slice(0, 1));
		expect(one.find((l) => l.id === "route")!.props.data).toEqual([]);
		expect(one.find((l) => l.id === "stop-badges")!.props.data).toHaveLength(1);
	});
});

function byIdOf(stops: typeof t112, id: string): any {
	return buildTripLayers(stops).find((l) => l.id === id);
}
