import { describe, expect, it } from "vitest";
import { distanceKm, estimatePriceYen } from "./pricing";

const kanazawa: [number, number] = [136.656, 36.578];
const niigata: [number, number] = [139.036, 37.916];

describe("distanceKm", () => {
	it("matches the true straight-line distance Kanazawa depot to Niigata market (about 257.9 km)", () => {
		expect(Math.abs(distanceKm(kanazawa, niigata) - 257.9)).toBeLessThan(3);
	});
	it("is zero for the same point and symmetric", () => {
		expect(distanceKm(kanazawa, kanazawa)).toBe(0);
		expect(distanceKm(kanazawa, niigata)).toBeCloseTo(
			distanceKm(niigata, kanazawa),
			9,
		);
	});
});

describe("estimatePriceYen", () => {
	const base = { pallets: 2, chilled: false, priority: false, distanceKm: 100 };

	it("is the base fee at zero distance", () => {
		expect(estimatePriceYen({ ...base, distanceKm: 0 })).toBe(1000);
	});
	it("adds pallets x km x rate", () => {
		expect(estimatePriceYen(base)).toBe(7000);
	});
	it("always gives integers rounded to the nearest 10 yen", () => {
		for (const km of [0, 1.234, 57.77, 145.176, 257.89]) {
			for (const pallets of [0.1, 1, 2.5, 7.3]) {
				const p = estimatePriceYen({ ...base, pallets, distanceKm: km });
				expect(Number.isInteger(p)).toBe(true);
				expect(p % 10).toBe(0);
			}
		}
		expect(estimatePriceYen({ ...base, pallets: 1, distanceKm: 0.17 })).toBe(
			1010,
		);
	});
	it("applies the chilled and priority multipliers", () => {
		expect(estimatePriceYen({ ...base, chilled: true })).toBe(8400);
		expect(estimatePriceYen({ ...base, priority: true })).toBe(7700);
		expect(estimatePriceYen({ ...base, chilled: true, priority: true })).toBe(
			9240,
		);
	});
	it("never gets cheaper with more pallets", () => {
		let last = 0;
		for (let pallets = 0.5; pallets <= 16; pallets += 0.5) {
			const p = estimatePriceYen({ ...base, pallets });
			expect(p).toBeGreaterThanOrEqual(last);
			last = p;
		}
	});
});
