import { describe, expect, it } from "vitest";
import { dispatchNav } from "./nav";

describe("dispatchNav", () => {
	it("has the five items in order", () => {
		expect(dispatchNav.map((i) => i.label)).toEqual([
			"Dispatch",
			"Bookings",
			"Trips",
			"Feeder runs",
			"Billing",
		]);
	});

	it("has unique hrefs under /dispatch", () => {
		const hrefs = dispatchNav.map((i) => i.href);
		expect(new Set(hrefs).size).toBe(hrefs.length);
		for (const href of hrefs) expect(href.startsWith("/dispatch")).toBe(true);
	});
});
