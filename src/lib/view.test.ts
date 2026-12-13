import { describe, expect, it } from "vitest";
import type { BookingStatus, TripStatus, TripUpdate } from "./domain";
import {
	addedMinutesLabel,
	bookingRouteLabel,
	bookingStatusBadgeVariant,
	bookingStatusLabel,
	initials,
	roleTitle,
	loadRatio,
	palletsLabel,
	routeLabel,
	tripStatusBadgeVariant,
	tripStatusLabel,
	telHref,
	tripUpdateTitle,
	truckTypeLabel,
} from "./view";

describe("view", () => {
	it("bookingRouteLabel joins pick-up and drop-off", () => {
		expect(
			bookingRouteLabel({
				pickup: { id: "P-1", name: "Hakusan Farm", lngLat: [0, 0] },
				dropoff: { id: "P-2", name: "Kanazawa Market", lngLat: [0, 0] },
			}),
		).toBe("Hakusan Farm → Kanazawa Market");
	});

	it("palletsLabel is singular only for exactly one", () => {
		expect(palletsLabel(1)).toBe("1 pallet");
		expect(palletsLabel(1.5)).toBe("1.5 pallets");
		expect(palletsLabel(3)).toBe("3 pallets");
		expect(palletsLabel(0.5)).toBe("0.5 pallets");
	});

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

describe("initials", () => {
	it("takes two letters from two words", () => {
		expect(initials("Rui Nabeshima")).toBe("RN");
		expect(initials("rui nabeshima")).toBe("RN");
	});
	it("takes one letter from one word", () => {
		expect(initials("Rui")).toBe("R");
	});
	it("ignores extra spaces and words beyond the second", () => {
		expect(initials("  Rui   Nabeshima  ")).toBe("RN");
		expect(initials("Mary Jane Watson")).toBe("MJ");
	});
	it("handles Japanese names", () => {
		expect(initials("鍋島 瑠偉")).toBe("鍋瑠");
	});
	it("gives ? for empty or blank", () => {
		expect(initials("")).toBe("?");
		expect(initials("   ")).toBe("?");
	});
});

it("roleTitle capitalises the role name", () => {
	expect(roleTitle("shipper")).toBe("Shipper");
	expect(roleTitle("driver")).toBe("Driver");
});

describe("booking status", () => {
	it("labels every booking status", () => {
		const labels: Record<BookingStatus, string> = {
			open: "Finding a truck",
			matched: "Truck proposed",
			confirmed: "Confirmed",
		};
		for (const [status, label] of Object.entries(labels))
			expect(bookingStatusLabel(status as BookingStatus)).toBe(label);
	});
	it("maps booking statuses to badge variants", () => {
		expect(bookingStatusBadgeVariant("open")).toBe("outline");
		expect(bookingStatusBadgeVariant("matched")).toBe("proposed");
		expect(bookingStatusBadgeVariant("confirmed")).toBe("approved");
	});
});

describe("telHref", () => {
	it("keeps digits only", () => {
		expect(telHref("076-000-0000")).toBe("tel:0760000000");
		expect(telHref(" (076) 000 0000 ")).toBe("tel:0760000000");
	});
	it("keeps a leading plus", () => {
		expect(telHref("+81 76-000-0000")).toBe("tel:+81760000000");
		expect(telHref("81+76")).toBe("tel:8176");
	});
	it("returns undefined without digits", () => {
		expect(telHref("")).toBeUndefined();
		expect(telHref("n/a")).toBeUndefined();
	});
});

describe("trip update helpers", () => {
	const update = (n: number): TripUpdate => ({
		id: "U-1",
		tripId: "T-1",
		at: "2026-12-12T05:21:00Z",
		kind: "stops_added",
		addedMinutes: 10 * n,
		stops: Array.from({ length: n }, (_, i) => ({
			stopId: `S-${i}`,
			placeName: `Place ${i}`,
			kind: "pickup" as const,
			addedMinutes: 10,
		})),
	});
	it("titles by stop count", () => {
		expect(tripUpdateTitle(update(1))).toBe("1 stop added by matching");
		expect(tripUpdateTitle(update(2))).toBe("2 stops added by matching");
	});
	it("formats added minutes", () => {
		expect(addedMinutesLabel(28)).toBe("+28 min");
	});
});
