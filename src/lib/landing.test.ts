import { describe, expect, it } from "vitest";
import { AUTH_CALLBACK_PATH } from "@/lib/auth";
import {
	homePathFor,
	loginPath,
	postSignInPath,
	welcomePath,
} from "@/lib/landing";
import { paths } from "@/router";

const none = { role: null };
const driver = { role: "driver" as const };
const shipper = { role: "shipper" as const };

describe("homePathFor", () => {
	it("sends users without a role to welcome", () => {
		expect(homePathFor(none)).toBe("/welcome");
	});
	it("sends a role to its area", () => {
		expect(homePathFor(shipper)).toBe(paths.shipper());
		expect(homePathFor(driver)).toBe(paths.driver());
	});
});

describe("postSignInPath", () => {
	it("carries next to welcome when there is no role", () => {
		expect(postSignInPath(none, "/driver")).toBe("/welcome?next=%2Fdriver");
	});
	it("omits next when it is '/' or missing", () => {
		expect(postSignInPath(none, "/")).toBe("/welcome");
		expect(postSignInPath(none)).toBe("/welcome");
	});
	it("does not carry an unsafe next", () => {
		expect(postSignInPath(none, "//evil.com")).toBe("/welcome");
	});
	it("goes to a safe next inside the user's own area", () => {
		expect(postSignInPath(driver, "/driver/trips?x=1")).toBe(
			"/driver/trips?x=1",
		);
		expect(postSignInPath(shipper, "/shipper")).toBe("/shipper");
		expect(postSignInPath(shipper, "/pricing")).toBe("/pricing");
	});
	it("keeps a user out of the other role's area", () => {
		expect(postSignInPath(shipper, "/driver")).toBe("/shipper");
		expect(postSignInPath(shipper, "/driver/x?y=1")).toBe("/shipper");
		expect(postSignInPath(driver, "/shipper/x")).toBe("/driver");
		expect(postSignInPath(shipper, "/drivers")).toBe("/drivers");
	});
	it("falls back to home for missing or unsafe next", () => {
		expect(postSignInPath(driver)).toBe("/driver");
		expect(postSignInPath(shipper, "//evil.com")).toBe("/shipper");
		expect(postSignInPath(shipper, "https://evil.com")).toBe("/shipper");
		expect(postSignInPath(driver, 42)).toBe("/driver");
	});
	it("never loops back into an auth page", () => {
		for (const next of [
			"/login",
			"/login?next=%2Fdriver",
			"/auth/callback",
			"/auth/callback?next=%2F",
			"/welcome",
			"/welcome/x",
		]) {
			expect(postSignInPath(driver, next)).toBe("/driver");
			expect(postSignInPath(shipper, next)).toBe("/shipper");
			expect(postSignInPath(none, next)).toBe("/welcome");
		}
	});
	it("does not treat look-alike paths as auth pages", () => {
		expect(postSignInPath(shipper, "/loginx")).toBe("/loginx");
	});
});

describe("loginPath", () => {
	it("carries a safe next only", () => {
		expect(loginPath("/driver")).toBe("/login?next=%2Fdriver");
		expect(loginPath("/")).toBe("/login");
		expect(loginPath("//evil.com")).toBe("/login");
		expect(loginPath("/welcome")).toBe("/login");
		expect(loginPath(undefined)).toBe("/login");
	});
});

describe("paths", () => {
	it("the callback route matches the path Supabase redirects to", () => {
		expect(paths.auth.callback()).toBe(AUTH_CALLBACK_PATH);
	});
});

describe("welcomePath", () => {
	it("carries a safe next", () => {
		expect(welcomePath("/driver?x=1")).toBe("/welcome?next=%2Fdriver%3Fx%3D1");
	});
	it("omits next when missing, '/', unsafe or an auth page", () => {
		expect(welcomePath()).toBe("/welcome");
		expect(welcomePath("/")).toBe("/welcome");
		expect(welcomePath("//evil.com")).toBe("/welcome");
		expect(welcomePath("/login")).toBe("/welcome");
	});
});
