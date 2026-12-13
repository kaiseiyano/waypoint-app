import { describe, expect, it } from "vitest";
import { safeNextPath } from "./next";

describe("safeNextPath", () => {
	it.each([
		"/",
		"/shipper",
		"/shipper/new?x=1#y",
		"/a/b/c",
		"/driver/trips/T-1",
	])("allows %j", (p) => {
		expect(safeNextPath(p)).toBe(p);
	});

	it.each([
		"https://evil.com",
		"http://evil.com/x",
		"//evil.com",
		"///evil.com",
		"/\\evil.com",
		"\\evil.com",
		"/a\\b",
		"javascript:alert(1)",
		"data:text/html,x",
		" /x",
		"\t/x",
		"\n/x",
		"/\t/evil.com",
		"/\n/evil.com",
		"/x y",
		"/x\u0000",
		"x",
		"",
		"?a=1",
	])("rejects %j", (p) => {
		expect(safeNextPath(p)).toBe("/");
	});

	it.each([undefined, null, 1, {}, ["/x"], true])(
		"rejects non-string %j",
		(v) => {
			expect(safeNextPath(v)).toBe("/");
		},
	);
});
