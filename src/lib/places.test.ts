import { describe, expect, it } from "vitest";
import {
	KNOWN_PLACES,
	knownPlaceByKey,
	matchKnownPlace,
	placeChoiceFor,
	resolvePlaceChoice,
	samePoint,
	STORED_PLACE,
	toPlace,
} from "./places";

describe("KNOWN_PLACES", () => {
	it("is sorted by name", () => {
		const names = KNOWN_PLACES.map((p) => p.name);
		expect(names).toEqual([...names].sort());
	});
	it("has unique keys, none of them the stored-place value", () => {
		const keys = KNOWN_PLACES.map((p) => p.key);
		expect(new Set(keys).size).toBe(keys.length);
		expect(keys).not.toContain(STORED_PLACE);
	});
	it("has coordinates that are valid [longitude, latitude] pairs", () => {
		for (const p of KNOWN_PLACES) {
			expect(Math.abs(p.lngLat[0])).toBeLessThanOrEqual(180);
			expect(Math.abs(p.lngLat[1])).toBeLessThanOrEqual(90);
		}
	});
});

describe("knownPlaceByKey", () => {
	it("finds a place by its key", () => {
		expect(knownPlaceByKey("kanazawa")?.name).toBe("Kanazawa depot");
	});
	it("returns undefined for an unknown or empty key", () => {
		expect(knownPlaceByKey("nowhere")).toBeUndefined();
		expect(knownPlaceByKey("")).toBeUndefined();
	});
});

describe("samePoint", () => {
	it("is true for identical coordinates", () => {
		expect(samePoint([137.341, 36.765], [137.341, 36.765])).toBe(true);
	});
	it("is true when both axes differ by well under about 10 m", () => {
		expect(samePoint([137.341, 36.765], [137.34105, 36.76505])).toBe(true);
	});
	it("is false when one axis differs by more than the tolerance", () => {
		expect(samePoint([137.341, 36.765], [137.34111, 36.765])).toBe(false);
		expect(samePoint([137.341, 36.765], [137.341, 36.76511])).toBe(false);
	});
});

describe("matchKnownPlace", () => {
	it("finds the known place at the same coordinates", () => {
		expect(matchKnownPlace({ lngLat: [136.656, 36.578] })?.key).toBe(
			"kanazawa",
		);
	});
	it("matches a point a few metres away", () => {
		expect(matchKnownPlace({ lngLat: [136.65603, 36.57803] })?.key).toBe(
			"kanazawa",
		);
	});
	it("returns undefined for coordinates that are not a known place", () => {
		expect(matchKnownPlace({ lngLat: [139.7, 35.68] })).toBeUndefined();
	});
});

describe("toPlace", () => {
	it("drops the key and keeps name and coordinates", () => {
		const known = knownPlaceByKey("joetsu")!;
		expect(toPlace(known)).toEqual({
			name: "Joetsu",
			lngLat: [138.236, 37.148],
		});
		expect("key" in toPlace(known)).toBe(false);
	});
	it("copies the coordinate pair instead of sharing it", () => {
		const known = knownPlaceByKey("joetsu")!;
		expect(toPlace(known).lngLat).not.toBe(known.lngLat);
	});
});

describe("placeChoiceFor", () => {
	it("returns the known key for a place at a known point, whatever its name", () => {
		expect(
			placeChoiceFor({ name: "Hakusan base", lngLat: [137.341, 36.765] }),
		).toBe("hakusan");
	});
	it("returns STORED_PLACE for a place that is not known", () => {
		expect(placeChoiceFor({ name: "Tokyo", lngLat: [139.7, 35.68] })).toBe(
			STORED_PLACE,
		);
	});
});

describe("resolvePlaceChoice", () => {
	it("returns the known place for its key", () => {
		expect(resolvePlaceChoice("nagaoka")).toEqual({
			name: "Nagaoka",
			lngLat: [138.851, 37.446],
		});
	});
	it("returns null for an empty or unknown value", () => {
		expect(resolvePlaceChoice("")).toBeNull();
		expect(resolvePlaceChoice("nowhere")).toBeNull();
		expect(
			resolvePlaceChoice("nowhere", { name: "X", lngLat: [1, 2] }),
		).toBeNull();
	});
	it("does not leak the key into the result", () => {
		expect(resolvePlaceChoice("uozu")).not.toHaveProperty("key");
	});
	it("keeps the stored place's own name when its point matches the chosen known place", () => {
		const stored = { name: "Hakusan base", lngLat: [137.341, 36.765] } as const;
		expect(
			resolvePlaceChoice("hakusan", { ...stored, lngLat: [...stored.lngLat] }),
		).toEqual(stored);
	});
	it("uses the known place when the stored place is somewhere else", () => {
		const stored = {
			name: "Tokyo",
			lngLat: [139.7, 35.68] as [number, number],
		};
		expect(resolvePlaceChoice("hakusan", stored)).toEqual({
			name: "Hakusan base (Namerikawa)",
			lngLat: [137.341, 36.765],
		});
	});
	it("returns a copy of the stored place for STORED_PLACE", () => {
		const stored = {
			name: "Tokyo",
			lngLat: [139.7, 35.68] as [number, number],
		};
		const result = resolvePlaceChoice(STORED_PLACE, stored);
		expect(result).toEqual(stored);
		expect(result).not.toBe(stored);
		expect(result?.lngLat).not.toBe(stored.lngLat);
	});
	it("returns null for STORED_PLACE when there is no stored place", () => {
		expect(resolvePlaceChoice(STORED_PLACE)).toBeNull();
	});
});
