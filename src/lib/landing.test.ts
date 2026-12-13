import { describe, expect, it } from "vitest";
import { AUTH_CALLBACK_PATH } from "@/lib/auth";
import { homePathFor, loginPath, postSignInPath } from "@/lib/landing";
import { paths } from "@/router";

const none = { roles: [] as never[] };
const driver = { roles: ["driver" as const] };
const shipper = { roles: ["shipper" as const] };
const dispatcher = { roles: ["dispatcher" as const] };
const many = { roles: ["shipper" as const, "driver" as const] };

describe("homePathFor", () => {
	it("sends users without a role to welcome", () => {
		expect(homePathFor(none)).toBe("/welcome");
	});
	it("sends a single role to its area", () => {
		expect(homePathFor(dispatcher)).toBe(paths.dispatch());
		expect(homePathFor(shipper)).toBe(paths.shipper());
		expect(homePathFor(driver)).toBe(paths.driver());
	});
	it("sends several roles to the launcher", () => {
		expect(homePathFor(many)).toBe(paths());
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
	it("goes to a safe next when there are roles", () => {
		expect(postSignInPath(many, "/driver")).toBe("/driver");
		expect(postSignInPath(shipper, "/dispatch/trips?x=1")).toBe(
			"/dispatch/trips?x=1",
		);
	});
	it("falls back to home for missing or unsafe next", () => {
		expect(postSignInPath(driver)).toBe("/driver");
		expect(postSignInPath(many, "//evil.com")).toBe("/");
		expect(postSignInPath(many, "https://evil.com")).toBe("/");
		expect(postSignInPath(many, 42)).toBe("/");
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
			expect(postSignInPath(many, next)).toBe("/");
			expect(postSignInPath(none, next)).toBe("/welcome");
		}
	});
	it("does not treat look-alike paths as auth pages", () => {
		expect(postSignInPath(many, "/loginx")).toBe("/loginx");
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
