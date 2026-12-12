import { describe, expect, it } from "vitest";
import { formatPercent, formatTimeJst, formatYen } from "./format";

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
