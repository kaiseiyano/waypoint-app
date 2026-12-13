import { describe, expect, it } from "vitest";
import {
	checkPlace,
	checkWindowRows,
	checkWindows,
	isBlankRow,
} from "./windows";

describe("checkWindowRows", () => {
	it("converts valid JST rows to UTC and reports no errors", () => {
		const { windows, errors } = checkWindowRows([
			{ startsAt: "2026-12-12T13:00", endsAt: "2026-12-12T18:00" },
		]);
		expect(windows).toEqual([
			{ startsAt: "2026-12-12T04:00:00Z", endsAt: "2026-12-12T09:00:00Z" },
		]);
		expect(errors).toEqual([{}]);
	});
	it("returns nothing for no rows", () => {
		expect(checkWindowRows([])).toEqual({ windows: [], errors: [] });
	});
	it("asks for a blank start and a blank end on their own fields", () => {
		const { windows, errors } = checkWindowRows([
			{ startsAt: "", endsAt: "2026-12-12T18:00" },
			{ startsAt: "2026-12-12T13:00", endsAt: "  " },
		]);
		expect(windows).toEqual([null, null]);
		expect(errors[0]).toEqual({ startsAt: "Choose when it starts." });
		expect(errors[1]).toEqual({ endsAt: "Choose when it ends." });
	});
	it("reports both fields of a fully blank row", () => {
		const { errors } = checkWindowRows([{ startsAt: "", endsAt: "" }]);
		expect(errors[0]).toEqual({
			startsAt: "Choose when it starts.",
			endsAt: "Choose when it ends.",
		});
	});
	it("flags an invalid date or time on the field that holds it", () => {
		const { windows, errors } = checkWindowRows([
			{ startsAt: "2026-02-30T10:00", endsAt: "2026-12-12T18:00" },
			{ startsAt: "2026-12-12T13:00", endsAt: "tomorrow" },
		]);
		expect(windows).toEqual([null, null]);
		expect(errors[0]).toEqual({ startsAt: "Enter a date and time." });
		expect(errors[1]).toEqual({ endsAt: "Enter a date and time." });
	});
	it("puts end-before-start on the end field", () => {
		const { windows, errors } = checkWindowRows([
			{ startsAt: "2026-12-12T18:00", endsAt: "2026-12-12T13:00" },
		]);
		expect(windows).toEqual([null]);
		expect(errors[0]).toEqual({ endsAt: "End must be after start." });
	});
	it("treats an end equal to the start as end-before-start", () => {
		const { errors } = checkWindowRows([
			{ startsAt: "2026-12-12T13:00", endsAt: "2026-12-12T13:00" },
		]);
		expect(errors[0].endsAt).toBe("End must be after start.");
	});
	it("reports an overlap on the later window's start, whatever the row order", () => {
		const { windows, errors } = checkWindowRows([
			{ startsAt: "2026-12-12T15:00", endsAt: "2026-12-12T19:00" },
			{ startsAt: "2026-12-12T13:00", endsAt: "2026-12-12T16:00" },
		]);
		expect(windows.every((w) => w !== null)).toBe(true);
		expect(errors[0]).toEqual({ startsAt: "This overlaps another window." });
		expect(errors[1]).toEqual({});
	});
	it("flags a window that sits inside an earlier long one", () => {
		const { errors } = checkWindowRows([
			{ startsAt: "2026-12-12T09:00", endsAt: "2026-12-12T20:00" },
			{ startsAt: "2026-12-12T10:00", endsAt: "2026-12-12T11:00" },
			{ startsAt: "2026-12-12T12:00", endsAt: "2026-12-12T13:00" },
		]);
		expect(errors[0]).toEqual({});
		expect(errors[1].startsAt).toBe("This overlaps another window.");
		expect(errors[2].startsAt).toBe("This overlaps another window.");
	});
	it("allows windows that touch", () => {
		const { windows, errors } = checkWindowRows([
			{ startsAt: "2026-12-12T13:00", endsAt: "2026-12-12T15:00" },
			{ startsAt: "2026-12-12T15:00", endsAt: "2026-12-12T18:00" },
		]);
		expect(errors).toEqual([{}, {}]);
		expect(windows.every((w) => w !== null)).toBe(true);
	});
	it("does not count a row with an invalid time as overlapping", () => {
		// A row with a start problem has no window, so it cannot overlap anything.
		const { windows, errors } = checkWindowRows([
			{ startsAt: "2026-12-12T13:00", endsAt: "2026-12-12T18:00" },
			{ startsAt: "oops", endsAt: "2026-12-12T16:00" },
		]);
		expect(windows[1]).toBeNull();
		expect(errors[1]).toEqual({ startsAt: "Enter a date and time." });
		expect(errors[0]).toEqual({});
	});
	it("returns errors and windows index for index with the input", () => {
		const { windows, errors } = checkWindowRows([
			{ startsAt: "2026-12-12T13:00", endsAt: "2026-12-12T14:00" },
			{ startsAt: "", endsAt: "" },
			{ startsAt: "2026-12-12T15:00", endsAt: "2026-12-12T16:00" },
		]);
		expect(windows.map((w) => w !== null)).toEqual([true, false, true]);
		expect(errors.map((e) => Object.keys(e).length)).toEqual([0, 2, 0]);
	});
});

describe("isBlankRow", () => {
	it("is true when every string field is empty or whitespace", () => {
		expect(
			isBlankRow({ startsAt: "", endsAt: "  ", availablePallets: "" }),
		).toBe(true);
	});
	it("is false when any field has text", () => {
		expect(
			isBlankRow({ startsAt: "", endsAt: "", availablePallets: "3" }),
		).toBe(false);
	});
	it("ignores fields that are not strings", () => {
		expect(isBlankRow({ startsAt: "", storedPlace: { name: "X" } })).toBe(true);
	});
	it("is true for an object with no fields", () => {
		expect(isBlankRow({})).toBe(true);
	});
});

describe("checkWindows", () => {
	const w = (startsAt: string, endsAt: string) => ({ startsAt, endsAt });

	it("accepts no windows, one window and touching windows", () => {
		expect(checkWindows([])).toBeNull();
		expect(
			checkWindows([w("2026-12-12T04:00:00Z", "2026-12-12T09:00:00Z")]),
		).toBeNull();
		expect(
			checkWindows([
				w("2026-12-12T04:00:00Z", "2026-12-12T09:00:00Z"),
				w("2026-12-12T09:00:00Z", "2026-12-12T10:00:00Z"),
			]),
		).toBeNull();
	});
	it("rejects a window that ends at or before its start", () => {
		expect(
			checkWindows([w("2026-12-12T09:00:00Z", "2026-12-12T04:00:00Z")]),
		).toBe("A window must start before it ends.");
		expect(
			checkWindows([w("2026-12-12T09:00:00Z", "2026-12-12T09:00:00Z")]),
		).toBe("A window must start before it ends.");
	});
	it("rejects overlapping windows given in any order", () => {
		expect(
			checkWindows([
				w("2026-12-12T08:00:00Z", "2026-12-12T11:00:00Z"),
				w("2026-12-12T04:00:00Z", "2026-12-12T09:00:00Z"),
			]),
		).toBe("Time windows must not overlap.");
	});
	it("reports a bad window before an overlap", () => {
		expect(
			checkWindows([
				w("2026-12-12T04:00:00Z", "2026-12-12T09:00:00Z"),
				w("2026-12-12T08:00:00Z", "2026-12-12T08:00:00Z"),
			]),
		).toBe("A window must start before it ends.");
	});
});

describe("checkPlace", () => {
	it("accepts a named place with in-range coordinates", () => {
		expect(
			checkPlace({ name: "Kanazawa", lngLat: [136.656, 36.578] }),
		).toBeNull();
	});
	it("accepts the coordinate extremes", () => {
		expect(checkPlace({ name: "A", lngLat: [-180, -90] })).toBeNull();
		expect(checkPlace({ name: "A", lngLat: [180, 90] })).toBeNull();
	});
	it("requires a non-blank string name", () => {
		const message = "A place name is required.";
		expect(checkPlace({ lngLat: [1, 2] })).toBe(message);
		expect(checkPlace({ name: "   ", lngLat: [1, 2] })).toBe(message);
		expect(checkPlace({ name: 5, lngLat: [1, 2] })).toBe(message);
	});
	it("checks the name before the coordinates", () => {
		expect(checkPlace({})).toBe("A place name is required.");
	});
	it("rejects coordinates out of range, missing or not numbers", () => {
		const message = "Expected [longitude, latitude] in degrees.";
		expect(checkPlace({ name: "A", lngLat: [181, 0] })).toBe(message);
		expect(checkPlace({ name: "A", lngLat: [0, -91] })).toBe(message);
		expect(checkPlace({ name: "A" })).toBe(message);
		expect(checkPlace({ name: "A", lngLat: "1,2" })).toBe(message);
		expect(checkPlace({ name: "A", lngLat: [1] })).toBe(message);
		expect(checkPlace({ name: "A", lngLat: ["1", "2"] })).toBe(message);
		expect(checkPlace({ name: "A", lngLat: [NaN, 36] })).toBe(message);
		expect(checkPlace({ name: "A", lngLat: [137, Infinity] })).toBe(message);
	});
});
