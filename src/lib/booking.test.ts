import { describe, expect, it } from "vitest";
import {
	checkBookingInput,
	firstInvalidField,
	parseBookingForm,
	emptyBookingForm,
} from "./booking";
import type { BookingInput } from "./domain";
import type { BookingFormValues } from "./booking";

// 2026-12-12 12:00 JST
const now = new Date("2026-12-12T03:00:00Z");

const valid = (over: Partial<BookingFormValues> = {}): BookingFormValues => ({
	cargo: "  Peaches, 40 boxes  ",
	pallets: " 2.5 ",
	pickupId: "P-1",
	dropoffId: "P-2",
	readyAt: "2026-12-12T14:00",
	deliverBy: "2026-12-12T18:00",
	chilled: true,
	priority: false,
	...over,
});

function errorsOf(over: Partial<BookingFormValues>) {
	const r = parseBookingForm(valid(over), now);
	return r.ok ? {} : r.errors;
}

describe("parseBookingForm", () => {
	it("returns trimmed, typed input with UTC times", () => {
		expect(parseBookingForm(valid(), now)).toEqual({
			ok: true,
			input: {
				cargo: "Peaches, 40 boxes",
				pallets: 2.5,
				pickupId: "P-1",
				dropoffId: "P-2",
				readyAt: "2026-12-12T05:00:00Z",
				deliverBy: "2026-12-12T09:00:00Z",
				chilled: true,
				priority: false,
			},
		});
	});

	it("returns every error at once on an empty form", () => {
		const r = parseBookingForm(emptyBookingForm(), now);
		expect(r.ok).toBe(false);
		if (!r.ok)
			expect(Object.keys(r.errors).sort()).toEqual([
				"cargo",
				"deliverBy",
				"dropoffId",
				"pallets",
				"pickupId",
				"readyAt",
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

	it("checks places", () => {
		expect(errorsOf({ pickupId: "" }).pickupId).toBe(
			"Choose where to pick up.",
		);
		expect(errorsOf({ dropoffId: "" }).dropoffId).toBe(
			"Choose where it's going.",
		);
		const same = errorsOf({ pickupId: "P-1", dropoffId: "P-1" });
		expect(same.dropoffId).toBe(
			"Pick-up and delivery can't be the same place.",
		);
		expect(same.pickupId).toBeUndefined();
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
		pickupId: "P-1",
		dropoffId: "P-2",
		readyAt: "2026-12-12T05:00:00Z",
		deliverBy: "2026-12-12T09:00:00Z",
		chilled: false,
		priority: false,
		...over,
	});

	it("accepts what parseBookingForm produces", () => {
		const r = parseBookingForm(valid(), now);
		expect(r.ok && checkBookingInput(r.input, now)).toBeNull();
		expect(checkBookingInput(input(), now)).toBeNull();
	});

	it("checks cargo", () => {
		expect(checkBookingInput(input({ cargo: "   " }), now)).toMatch(/sending/);
		expect(checkBookingInput(input({ cargo: "x".repeat(121) }), now)).toMatch(
			/120/,
		);
		expect(
			checkBookingInput(input({ cargo: "x".repeat(120) }), now),
		).toBeNull();
	});

	it("checks pallets", () => {
		for (const pallets of [0, -1, NaN, Infinity])
			expect(checkBookingInput(input({ pallets }), now)).toMatch(/above 0/);
		expect(checkBookingInput(input({ pallets: 17 }), now)).toMatch(/16/);
		expect(checkBookingInput(input({ pallets: 2.55 }), now)).toMatch(/decimal/);
		expect(checkBookingInput(input({ pallets: 16 }), now)).toBeNull();
		expect(checkBookingInput(input({ pallets: 0.1 }), now)).toBeNull();
	});

	it("checks places", () => {
		expect(checkBookingInput(input({ pickupId: "" }), now)).toMatch(/pick up/);
		expect(checkBookingInput(input({ dropoffId: "" }), now)).toMatch(/going/);
		expect(checkBookingInput(input({ dropoffId: "P-1" }), now)).toMatch(
			/same place/,
		);
	});

	it("checks times", () => {
		expect(checkBookingInput(input({ readyAt: "soon" }), now)).toMatch(
			/Ready from is not a valid/,
		);
		// No zone: would be read in the machine's own zone, so it's refused.
		expect(
			checkBookingInput(input({ readyAt: "2026-12-12T05:00:00" }), now),
		).toMatch(/Ready from is not a valid/);
		// An explicit offset is fine: 14:00+09:00 is 05:00Z.
		expect(
			checkBookingInput(input({ readyAt: "2026-12-12T14:00:00+09:00" }), now),
		).toBeNull();
		expect(checkBookingInput(input({ deliverBy: "" }), now)).toMatch(
			/Deliver by is not a valid/,
		);
		// 15 min grace: 11:45 JST is fine, 11:44 is not.
		expect(
			checkBookingInput(
				input({
					readyAt: "2026-12-12T02:45:00Z",
					deliverBy: "2026-12-12T09:00:00Z",
				}),
				now,
			),
		).toBeNull();
		expect(
			checkBookingInput(input({ readyAt: "2026-12-12T02:44:00Z" }), now),
		).toMatch(/passed/);
		expect(
			checkBookingInput(input({ deliverBy: "2026-12-12T05:00:00Z" }), now),
		).toMatch(/after Ready from/);
		expect(
			checkBookingInput(
				input({
					readyAt: "2027-02-01T00:00:00Z",
					deliverBy: "2027-02-02T00:00:00Z",
				}),
				now,
			),
		).toMatch(/30 days/);
		expect(
			checkBookingInput(input({ deliverBy: "2027-02-02T00:00:00Z" }), now),
		).toMatch(/30 days/);
	});
});

describe("firstInvalidField", () => {
	it("returns the first errored field in form order", () => {
		expect(
			firstInvalidField({ deliverBy: "x", pickupId: "y", pallets: "z" }),
		).toBe("pallets");
		expect(firstInvalidField({ readyAt: "x", deliverBy: "y" })).toBe("readyAt");
	});

	it("returns null when there are no errors", () => {
		expect(firstInvalidField({})).toBeNull();
	});
});
