import { describe, expect, it } from "vitest";
import { ApiError, NotFoundError } from "./api/errors";
import type { BookingStatus, DeliveryMethod } from "./domain";
import {
	apiErrorMessage,
	bookingStatusBadgeVariant,
	bookingStatusLabel,
	deliveryMethodBadgeVariant,
	deliveryMethodLabel,
	dimensionsLabel,
	initials,
	loadRatio,
	palletsLabel,
	roleTitle,
	routeLabel,
	truckTypeLabel,
} from "./view";

describe("view", () => {
	it("palletsLabel is singular only for exactly one", () => {
		expect(palletsLabel(1)).toBe("1 pallet");
		expect(palletsLabel(1.5)).toBe("1.5 pallets");
		expect(palletsLabel(3)).toBe("3 pallets");
		expect(palletsLabel(0.5)).toBe("0.5 pallets");
	});

	it("dimensionsLabel reads length × width × height", () => {
		expect(dimensionsLabel({ length: 110, width: 110, height: 95 })).toBe(
			"110 × 110 × 95 cm",
		);
	});

	it("loadRatio divides and guards zero capacity", () => {
		expect(loadRatio(4, 16)).toBe(0.25);
		expect(loadRatio(4, 0)).toBe(0);
	});

	it("routeLabel joins origin and destination", () => {
		expect(
			routeLabel({
				origin: { name: "Kanazawa depot" },
				destination: { name: "Niigata market" },
			}),
		).toBe("Kanazawa depot → Niigata market");
	});

	it("labels truck types", () => {
		expect(truckTypeLabel("dry")).toBe("Dry");
		expect(truckTypeLabel("chilled")).toBe("Chilled");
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
			pending: "Planning",
			scheduled: "Scheduled",
			unassigned: "No truck yet",
		};
		for (const [status, label] of Object.entries(labels))
			expect(bookingStatusLabel(status as BookingStatus)).toBe(label);
	});
	it("maps booking statuses to badge variants", () => {
		expect(bookingStatusBadgeVariant("pending")).toBe("outline");
		expect(bookingStatusBadgeVariant("scheduled")).toBe("approved");
		expect(bookingStatusBadgeVariant("unassigned")).toBe("proposed");
	});
});

describe("delivery method", () => {
	it("labels both methods", () => {
		const labels: Record<DeliveryMethod, string> = {
			conventional: "Direct",
			waypoint: "Waypoint",
		};
		for (const [method, label] of Object.entries(labels))
			expect(deliveryMethodLabel(method as DeliveryMethod)).toBe(label);
	});
	it("gives waypoint the map's blue and direct a neutral badge", () => {
		expect(deliveryMethodBadgeVariant("waypoint")).toBe("added");
		expect(deliveryMethodBadgeVariant("conventional")).toBe("secondary");
	});
});

describe("apiErrorMessage", () => {
	it("explains a 401 and a 403 in plain words", () => {
		const unknown = new ApiError(
			"unauthorized",
			"Provide a valid bearer token.",
			{
				status: 401,
			},
		);
		const wrongRole = new ApiError("forbidden", "Shipper account required.", {
			status: 403,
		});
		expect(apiErrorMessage(unknown, "x")).toMatch(/doesn't recognise/);
		expect(apiErrorMessage(wrongRole, "x")).toMatch(/role/);
	});
	it("passes other API messages through", () => {
		const invalid = new ApiError(
			"invalid_input",
			"readyAt must precede deliverBy.",
			{
				status: 422,
			},
		);
		expect(apiErrorMessage(invalid, "x")).toBe(
			"readyAt must precede deliverBy.",
		);
		expect(apiErrorMessage(new NotFoundError("Booking", "B-1"), "x")).toBe(
			"Booking B-1 not found.",
		);
	});
	it("uses the fallback for anything that isn't an API error", () => {
		expect(apiErrorMessage(new Error("boom"), "Please try again.")).toBe(
			"Please try again.",
		);
		expect(apiErrorMessage("nope", "Please try again.")).toBe(
			"Please try again.",
		);
	});
});
