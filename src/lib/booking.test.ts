import { describe, expect, it } from "vitest";
import { hakusanWarehouse } from "./api/fixtures";
import {
	checkBookingInput,
	decodeLocation,
	emptyBookingForm,
	fieldFromPointer,
	firstInvalidField,
	locationName,
	locationPoint,
	parseBookingForm,
	placeChoice,
	warehouseChoice,
	type BookingFormValues,
} from "./booking";
import type { BookingInput, Warehouse } from "./domain";

// 2026-12-12 12:00 JST
const now = new Date("2026-12-12T03:00:00Z");
const warehouses: Warehouse[] = [hakusanWarehouse];

const valid = (over: Partial<BookingFormValues> = {}): BookingFormValues => ({
	cargo: "  Peaches, 40 boxes  ",
	pallets: " 2.5 ",
	length: " 110 ",
	width: "110",
	height: "95.5",
	pickup: warehouseChoice("WH-hakusan"),
	dropoff: placeChoice("niigata"),
	readyAt: "2026-12-12T14:00",
	deliverBy: "2026-12-12T18:00",
	chilled: true,
	...over,
});

function errorsOf(over: Partial<BookingFormValues>) {
	const r = parseBookingForm(valid(over), now, warehouses);
	return r.ok ? {} : r.errors;
}

describe("locations", () => {
	it("decodes a warehouse choice to its id, and a known place to name and point", () => {
		expect(decodeLocation("wh:WH-hakusan", warehouses)).toEqual({
			warehouseId: "WH-hakusan",
		});
		expect(decodeLocation(placeChoice("niigata"), warehouses)).toEqual({
			name: "Niigata produce market",
			lngLat: [139.036, 37.916],
		});
	});

	it("decodes nothing for an empty, unknown or foreign value", () => {
		for (const value of ["", "wh:WH-nope", "place:atlantis", "WH-hakusan"])
			expect(decodeLocation(value, warehouses), value).toBeNull();
	});

	it("names and places a location, falling back to a warehouse's id", () => {
		const wh = { warehouseId: "WH-hakusan" };
		expect(locationName(wh, warehouses)).toBe("Hakusan base");
		expect(locationPoint(wh, warehouses)).toEqual([137.341, 36.765]);
		expect(locationName({ warehouseId: "WH-gone" }, warehouses)).toBe(
			"WH-gone",
		);
		expect(locationPoint({ warehouseId: "WH-gone" }, warehouses)).toBeNull();
		const place = {
			name: "Uozu",
			lngLat: [137.409, 36.827] as [number, number],
		};
		expect(locationName(place, [])).toBe("Uozu");
		expect(locationPoint(place, [])).toEqual([137.409, 36.827]);
	});
});

describe("parseBookingForm", () => {
	it("returns trimmed, typed input with UTC times", () => {
		expect(parseBookingForm(valid(), now, warehouses)).toEqual({
			ok: true,
			input: {
				cargo: "Peaches, 40 boxes",
				pallets: 2.5,
				dimensionsCm: { length: 110, width: 110, height: 95.5 },
				pickup: { warehouseId: "WH-hakusan" },
				dropoff: { name: "Niigata produce market", lngLat: [139.036, 37.916] },
				readyAt: "2026-12-12T05:00:00Z",
				deliverBy: "2026-12-12T09:00:00Z",
				chilled: true,
			},
		});
	});

	it("returns every error at once on an empty form", () => {
		const r = parseBookingForm(emptyBookingForm(), now, warehouses);
		expect(r.ok).toBe(false);
		if (!r.ok)
			expect(Object.keys(r.errors).sort()).toEqual([
				"cargo",
				"deliverBy",
				"dropoff",
				"height",
				"length",
				"pallets",
				"pickup",
				"readyAt",
				"width",
			]);
	});

	it("checks cargo", () => {
		expect(errorsOf({ cargo: "" }).cargo).toBe("Say what you're sending.");
		expect(errorsOf({ cargo: "   " }).cargo).toBe("Say what you're sending.");
		expect(errorsOf({ cargo: "a".repeat(120) }).cargo).toBeUndefined();
		expect(errorsOf({ cargo: "a".repeat(121) }).cargo).toBe(
			"Use 120 characters or fewer.",
		);
		expect(errorsOf({ cargo: ` ${"a".repeat(120)} ` }).cargo).toBeUndefined();
	});

	it("checks pallets", () => {
		expect(errorsOf({ pallets: "" }).pallets).toBe("Enter how many pallets.");
		expect(errorsOf({ pallets: "  " }).pallets).toBe("Enter how many pallets.");
		expect(errorsOf({ pallets: "16" }).pallets).toBeUndefined();
		expect(errorsOf({ pallets: "16.1" }).pallets).toBe(
			"A booking can be up to 16 pallets.",
		);
		expect(errorsOf({ pallets: "17" }).pallets).toBe(
			"A booking can be up to 16 pallets.",
		);
		expect(errorsOf({ pallets: "0" }).pallets).toBe("Use a number above 0.");
		expect(errorsOf({ pallets: "0.0" }).pallets).toBe("Use a number above 0.");
		expect(errorsOf({ pallets: "-1" }).pallets).toBe("Use a number above 0.");
		expect(errorsOf({ pallets: "2.5" }).pallets).toBeUndefined();
		expect(errorsOf({ pallets: "0.1" }).pallets).toBeUndefined();
		expect(errorsOf({ pallets: "2.55" }).pallets).toBe(
			"Use at most one decimal place, like 2.5.",
		);
		expect(errorsOf({ pallets: "-2.5" }).pallets).toBe("Use a number above 0.");
		expect(errorsOf({ pallets: ".5" }).pallets).toBeUndefined();
		expect(errorsOf({ pallets: ".55" }).pallets).toBe(
			"Use at most one decimal place, like 2.5.",
		);
		for (const bad of ["1e1", "0x10", "abc", "Infinity", "NaN", "1,5", "2."])
			expect(errorsOf({ pallets: bad }).pallets, bad).toBe(
				"Enter a number, like 2 or 2.5.",
			);
	});

	it("checks the size", () => {
		expect(errorsOf({ length: "" }).length).toBe("Enter the length in cm.");
		expect(errorsOf({ width: " " }).width).toBe("Enter the width in cm.");
		expect(errorsOf({ height: "0" }).height).toBe("Use a number above 0.");
		expect(errorsOf({ height: "-5" }).height).toBe("Use a number above 0.");
		expect(errorsOf({ length: "1e2" }).length).toBe(
			"Enter a number in cm, like 110.",
		);
		expect(errorsOf({ length: "0.5", width: "250" })).toEqual({});
	});

	it("checks places", () => {
		expect(errorsOf({ pickup: "" }).pickup).toBe("Choose where to pick up.");
		expect(errorsOf({ pickup: "wh:WH-gone" }).pickup).toBe(
			"Choose where to pick up.",
		);
		expect(errorsOf({ dropoff: "" }).dropoff).toBe("Choose where it's going.");
		const same = errorsOf({
			pickup: placeChoice("uozu"),
			dropoff: placeChoice("uozu"),
		});
		expect(same.dropoff).toBe("Pick-up and delivery can't be the same place.");
		expect(same.pickup).toBeUndefined();
	});

	it("treats a warehouse and the known place at the same point as the same place", () => {
		expect(
			errorsOf({
				pickup: warehouseChoice("WH-hakusan"),
				dropoff: placeChoice("hakusan"),
			}).dropoff,
		).toBe("Pick-up and delivery can't be the same place.");
	});

	it("checks readyAt against the grace period", () => {
		expect(errorsOf({ readyAt: "" }).readyAt).toBe("Choose when it's ready.");
		expect(errorsOf({ readyAt: "2026-02-30T10:00" }).readyAt).toBe(
			"Enter a date and time.",
		);
		// now is 12:00 JST; grace is 15 minutes.
		expect(errorsOf({ readyAt: "2026-12-12T11:45" }).readyAt).toBeUndefined();
		expect(errorsOf({ readyAt: "2026-12-12T11:44" }).readyAt).toBe(
			"This time has passed. Choose a later time.",
		);
	});

	it("checks the 30 day limit on both times", () => {
		const tooFar = "Choose a time within the next 30 days.";
		// 30 days after now is 2027-01-11 12:00 JST.
		expect(
			errorsOf({ readyAt: "2027-01-11T12:00", deliverBy: "2027-01-11T12:00" }),
		).toEqual({ deliverBy: "Deliver by must be after Ready from." });
		expect(
			errorsOf({ readyAt: "2027-01-11T12:00", deliverBy: "2027-01-11T12:01" }),
		).toEqual({ deliverBy: tooFar });
		expect(errorsOf({ readyAt: "2027-01-11T12:01" }).readyAt).toBe(tooFar);
		expect(errorsOf({ deliverBy: "2027-01-11T12:00" })).toEqual({});
	});

	it("checks deliverBy", () => {
		expect(errorsOf({ deliverBy: "" }).deliverBy).toBe(
			"Choose when it must arrive.",
		);
		expect(errorsOf({ deliverBy: "nope" }).deliverBy).toBe(
			"Enter a date and time.",
		);
		expect(errorsOf({ deliverBy: "2026-12-12T14:00" }).deliverBy).toBe(
			"Deliver by must be after Ready from.",
		);
		expect(errorsOf({ deliverBy: "2026-12-12T13:59" }).deliverBy).toBe(
			"Deliver by must be after Ready from.",
		);
		expect(
			errorsOf({ deliverBy: "2026-12-12T14:01" }).deliverBy,
		).toBeUndefined();
		// Not compared when readyAt is invalid.
		expect(
			errorsOf({ readyAt: "", deliverBy: "2026-12-12T10:00" }).deliverBy,
		).toBeUndefined();
	});
});

describe("checkBookingInput", () => {
	const input = (over: Partial<BookingInput> = {}): BookingInput => ({
		cargo: "Peaches, 40 boxes",
		pallets: 2.5,
		dimensionsCm: { length: 110, width: 110, height: 95 },
		pickup: { warehouseId: "WH-hakusan" },
		dropoff: { name: "Niigata market", lngLat: [139.036, 37.916] },
		readyAt: "2026-12-12T05:00:00Z",
		deliverBy: "2026-12-12T09:00:00Z",
		chilled: false,
		...over,
	});
	const check = (over: Partial<BookingInput>) =>
		checkBookingInput(input(over), now);

	it("accepts what parseBookingForm produces", () => {
		const r = parseBookingForm(valid(), now, warehouses);
		expect(r.ok && checkBookingInput(r.input, now)).toBeNull();
		expect(checkBookingInput(input(), now)).toBeNull();
	});

	it("checks cargo and pallets, pointing at the field", () => {
		expect(check({ cargo: "   " })).toEqual({
			field: "/cargo",
			message: "Say what you're sending.",
		});
		expect(check({ cargo: "x".repeat(121) })?.message).toMatch(/120/);
		expect(check({ cargo: "x".repeat(120) })).toBeNull();
		for (const pallets of [0, -1, NaN, Infinity])
			expect(check({ pallets })?.field).toBe("/pallets");
		expect(check({ pallets: 17 })?.message).toMatch(/16/);
		expect(check({ pallets: 2.55 })?.message).toMatch(/decimal/);
		expect(check({ pallets: 16 })).toBeNull();
		expect(check({ pallets: 0.1 })).toBeNull();
	});

	it("checks the size", () => {
		expect(
			check({ dimensionsCm: { length: 110, width: 0, height: 95 } }),
		).toEqual({
			field: "/dimensionsCm/width",
			message: "The width must be a number of centimetres above 0.",
		});
	});

	it("checks both ends", () => {
		expect(check({ pickup: { warehouseId: "" } })?.field).toBe(
			"/pickup/warehouseId",
		);
		expect(check({ dropoff: { name: " ", lngLat: [139, 37] } })).toEqual({
			field: "/dropoff/name",
			message: "A place name is required.",
		});
		expect(check({ dropoff: { name: "Sea", lngLat: [200, 37] } })).toEqual({
			field: "/dropoff/lngLat",
			message: "Expected [longitude, latitude] in degrees.",
		});
	});

	it("checks times", () => {
		expect(check({ readyAt: "soon" })).toEqual({
			field: "/readyAt",
			message: "Use a UTC timestamp ending in Z.",
		});
		// The API takes UTC with a Z only: no zone, and no offset.
		expect(check({ readyAt: "2026-12-12T05:00:00" })?.field).toBe("/readyAt");
		expect(check({ readyAt: "2026-12-12T14:00:00+09:00" })?.field).toBe(
			"/readyAt",
		);
		expect(check({ deliverBy: "" })?.field).toBe("/deliverBy");
		// 15 min grace: 11:45 JST is fine, 11:44 is not.
		expect(check({ readyAt: "2026-12-12T02:45:00Z" })).toBeNull();
		expect(check({ readyAt: "2026-12-12T02:44:00Z" })?.message).toMatch(
			/passed/,
		);
		expect(check({ deliverBy: "2026-12-12T05:00:00Z" })?.message).toMatch(
			/after Ready from/,
		);
		expect(
			check({
				readyAt: "2027-02-01T00:00:00Z",
				deliverBy: "2027-02-02T00:00:00Z",
			})?.message,
		).toMatch(/30 days/);
		expect(check({ deliverBy: "2027-02-02T00:00:00Z" })).toMatchObject({
			field: "/deliverBy",
		});
	});
});

describe("fieldFromPointer", () => {
	it("maps the API's JSON pointers onto form fields", () => {
		expect(fieldFromPointer("/cargo")).toBe("cargo");
		expect(fieldFromPointer("/dimensionsCm/height")).toBe("height");
		expect(fieldFromPointer("/dimensionsCm")).toBe("length");
		expect(fieldFromPointer("/pickup/warehouseId")).toBe("pickup");
		expect(fieldFromPointer("/dropoff/lngLat")).toBe("dropoff");
		expect(fieldFromPointer("/deliverBy")).toBe("deliverBy");
	});

	it("returns null for nothing or a field the form doesn't have", () => {
		expect(fieldFromPointer(undefined)).toBeNull();
		expect(fieldFromPointer("")).toBeNull();
		expect(fieldFromPointer("/chilled")).toBeNull();
		expect(fieldFromPointer("/priority")).toBeNull();
	});
});

describe("firstInvalidField", () => {
	it("returns the first errored field in form order", () => {
		expect(
			firstInvalidField({
				deliverBy: "x",
				pickup: "y",
				height: "w",
				pallets: "z",
			}),
		).toBe("pallets");
		expect(firstInvalidField({ dropoff: "x", width: "y" })).toBe("width");
		expect(firstInvalidField({ readyAt: "x", deliverBy: "y" })).toBe("readyAt");
	});

	it("returns null when there are no errors", () => {
		expect(firstInvalidField({})).toBeNull();
	});
});
