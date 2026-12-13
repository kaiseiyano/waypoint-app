import { describe, expect, it } from "vitest";
import { defaultFixtures } from "./api/fixtures";
import { buildTripLayers } from "./map-layers";
import { stopMarkerColor } from "./map-colors";
import { routePath, stopMarkers } from "./map";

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
			"stops",
			"stop-numbers",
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

	it("fills markers with stopMarkerColor", () => {
		const layer = byId("stops");
		const markers = stopMarkers(t112);
		expect(layer.props.data).toEqual(markers);
		expect(layer.props.data.map(layer.props.getFillColor)).toEqual(
			markers.map(stopMarkerColor),
		);
	});

	it("draws numbers and names with characterSet auto", () => {
		const numbers = byId("stop-numbers").props;
		const names = byId("place-names").props;
		expect(numbers.characterSet).toBe("auto");
		expect(names.characterSet).toBe("auto");
		expect(numbers.data.map(numbers.getText)).toEqual([
			"1",
			"2",
			"3",
			"4",
			"5",
		]);
		expect(names.data.map(names.getText)).toEqual(
			stopMarkers(t112).map((m) => m.name),
		);
		expect(names.fontSettings).toEqual({ sdf: true });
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
		expect(one.find((l) => l.id === "stops")!.props.data).toHaveLength(1);
	});
});

function byIdOf(stops: typeof t112, id: string): any {
	return buildTripLayers(stops).find((l) => l.id === id);
}
