import { describe, expect, it } from "vitest";
import { MAP_ATTRIBUTION_HTML } from "./constants";
import { MAP_BACKGROUND_CSS } from "./map-colors";
import { MAP_LABEL_FIELD, MAP_SOURCE_ID, MAP_STYLE } from "./map-style";

describe("MAP_STYLE", () => {
	it("starts with our background and has one vector source with attribution", () => {
		expect(MAP_STYLE.layers[0]).toMatchObject({
			id: "background",
			paint: { "background-color": MAP_BACKGROUND_CSS },
		});
		expect(Object.keys(MAP_STYLE.sources)).toEqual([MAP_SOURCE_ID]);
		expect(MAP_STYLE.sources[MAP_SOURCE_ID]).toMatchObject({
			type: "vector",
			attribution: MAP_ATTRIBUTION_HTML,
		});
	});

	it("has no sprite, raster or icon layers", () => {
		expect(MAP_STYLE.sprite).toBeUndefined();
		for (const l of MAP_STYLE.layers) {
			expect(l.type).not.toBe("raster");
			expect(JSON.stringify(l)).not.toContain("icon-image");
		}
	});

	it("uses the one label expression on every label", () => {
		const labels = MAP_STYLE.layers.filter((l) => l.type === "symbol");
		expect(labels.length).toBeGreaterThan(0);
		for (const l of labels)
			expect(l.layout?.["text-field"]).toEqual(MAP_LABEL_FIELD);
	});
});
