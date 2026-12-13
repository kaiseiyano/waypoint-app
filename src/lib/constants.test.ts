import { describe, expect, it } from "vitest";
import { APP_NAME, pageTitle } from "./constants";

describe("pageTitle", () => {
	it("appends the product name", () => {
		expect(pageTitle("Home")).toBe("Home - Waypoint");
		expect(pageTitle("Home")).toBe(`Home - ${APP_NAME}`);
	});
});
