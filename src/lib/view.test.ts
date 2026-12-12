import { describe, expect, it } from "vitest";
import type { TripStatus } from "./domain";
import {
	loadRatio,
	routeLabel,
	tripStatusBadgeVariant,
	tripStatusLabel,
	truckTypeLabel,
} from "./view";

describe("view", () => {
	it("loadRatio divides and guards zero capacity", () => {
		expect(loadRatio(4, 16)).toBe(0.25);
		expect(loadRatio(4, 0)).toBe(0);
	});
	it("routeLabel joins origin and destination", () => {
		expect(
			routeLabel({
				origin: { id: "a", name: "Kanazawa depot", lngLat: [0, 0] },
				destination: {
					id: "b",
					name: "Niigata produce market",
					lngLat: [0, 0],
				},
			}),
		).toBe("Kanazawa depot → Niigata produce market");
	});
	it("labels every status", () => {
		expect(tripStatusLabel("en_route")).toBe("En route");
		expect(tripStatusLabel("unmatched")).toBe("No match yet");
		expect(tripStatusLabel("proposed")).toBe("Proposed");
		expect(tripStatusLabel("approved")).toBe("Approved");
	});
	it("labels truck types", () => {
		expect(truckTypeLabel("dry")).toBe("Dry");
		expect(truckTypeLabel("chilled")).toBe("Chilled");
	});
	it("gives every status a badge variant", () => {
		const all: TripStatus[] = ["en_route", "unmatched", "proposed", "approved"];
		expect(all.map(tripStatusBadgeVariant)).toEqual([
			"secondary",
			"outline",
			"proposed",
			"approved",
		]);
	});
});
