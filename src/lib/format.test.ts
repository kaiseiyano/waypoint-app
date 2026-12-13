import { describe, expect, it } from "vitest";
import {
	formatDateTimeJst,
	formatPercent,
	formatTimeJst,
	formatYen,
	isoToJstLocal,
	jstLocalToIso,
} from "./format";

describe("formatYen", () => {
	it("formats with a thousands separator", () => {
		expect(formatYen(2040)).toBe("¥2,040");
		expect(formatYen(0)).toBe("¥0");
	});
	it("uses the half-width yen sign", () => {
		expect(formatYen(1000).charCodeAt(0)).toBe(0x00a5);
	});
	it("throws RangeError for non-integers", () => {
		expect(() => formatYen(10.5)).toThrow(RangeError);
	});
});

describe("formatTimeJst", () => {
	it("formats 24-hour JST", () => {
		expect(formatTimeJst("2026-12-12T06:00:00Z")).toBe("15:00");
	});
	it("rolls over to the next JST day", () => {
		expect(formatTimeJst("2026-12-12T15:30:00Z")).toBe("00:30");
	});
});

describe("formatPercent", () => {
	it("formats whole percents", () => {
		expect(formatPercent(0.45)).toBe("45%");
	});
	it("rounds to the nearest percent", () => {
		expect(formatPercent(0.271)).toBe("27%");
		expect(formatPercent(0.275)).toBe("28%");
	});
});

describe("jstLocalToIso", () => {
	it("reads the value as JST", () => {
		expect(jstLocalToIso("2026-12-12T14:00")).toBe("2026-12-12T05:00:00Z");
	});
	it("accepts seconds", () => {
		expect(jstLocalToIso("2026-12-12T14:00:30")).toBe("2026-12-12T05:00:30Z");
	});
	it("crosses midnight backwards", () => {
		expect(jstLocalToIso("2026-12-13T08:00")).toBe("2026-12-12T23:00:00Z");
	});
	it("returns null for empty, malformed or impossible values", () => {
		for (const bad of [
			"",
			"2026-12-12",
			"2026-12-12 14:00",
			"2026-12-12T14",
			"abc",
			"2026-02-30T10:00",
			"2026-12-12T24:00",
			"2026-13-01T10:00",
			"2026-12-12T10:60",
		])
			expect(jstLocalToIso(bad), bad).toBeNull();
	});
});

describe("isoToJstLocal", () => {
	it("formats in JST", () => {
		expect(isoToJstLocal("2026-12-12T23:00:00Z")).toBe("2026-12-13T08:00");
	});
	it("round-trips with jstLocalToIso", () => {
		for (const local of [
			"2026-12-12T14:00",
			"2026-01-01T00:00",
			"2026-12-31T23:59",
		])
			expect(isoToJstLocal(jstLocalToIso(local)!)).toBe(local);
	});
});

describe("formatDateTimeJst", () => {
	it("shows month/day and 24-hour time in JST", () => {
		expect(formatDateTimeJst("2026-12-12T05:00:00Z")).toBe("12/12 14:00");
	});
	it("rolls over to the next JST day", () => {
		expect(formatDateTimeJst("2026-12-12T15:30:00Z")).toBe("12/13 00:30");
	});
});
