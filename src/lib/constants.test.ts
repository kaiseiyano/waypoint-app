import { describe, expect, it } from "vitest";
import { APP_NAME, pageTitle } from "./constants";

describe("pageTitle", () => {
	it("appends the product name", () => {
		expect(pageTitle("Dispatch")).toBe("Dispatch - Waypoint");
		expect(pageTitle("Dispatch")).toBe(`Dispatch - ${APP_NAME}`);
	});
});
