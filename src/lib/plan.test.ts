import { describe, expect, it } from "vitest";
import { MONTHLY_PLAN_YEN } from "./constants";
import {
	PLAN_PERIOD_TEXT,
	planPriceText,
	planPriceWithPeriodText,
} from "./plan";

describe("shipper plan", () => {
	it("costs 4,500 yen a month", () => {
		expect(MONTHLY_PLAN_YEN).toBe(4500);
	});

	it("shows the price with the half-width yen sign", () => {
		expect(planPriceText()).toBe("¥4,500");
	});

	it("shows the price with its period", () => {
		expect(planPriceWithPeriodText()).toBe("¥4,500 / month");
	});

	it("exposes the period on its own", () => {
		expect(PLAN_PERIOD_TEXT).toBe("/ month");
	});
});
