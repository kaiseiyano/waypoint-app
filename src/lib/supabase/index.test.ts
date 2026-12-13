import { afterEach, describe, expect, it, vi } from "vitest";
import { readSupabaseEnv } from "./index";

describe("readSupabaseEnv", () => {
	it("returns both values when set", () => {
		expect(
			readSupabaseEnv({
				VITE_SUPABASE_URL: "https://x.supabase.co",
				VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
			}),
		).toEqual({
			url: "https://x.supabase.co",
			publishableKey: "sb_publishable_x",
		});
	});

	it("returns null when one is missing", () => {
		expect(readSupabaseEnv({ VITE_SUPABASE_URL: "https://x" })).toBeNull();
		expect(readSupabaseEnv({ VITE_SUPABASE_PUBLISHABLE_KEY: "k" })).toBeNull();
		expect(readSupabaseEnv({})).toBeNull();
	});

	it("returns null for empty or blank strings", () => {
		expect(
			readSupabaseEnv({
				VITE_SUPABASE_URL: "",
				VITE_SUPABASE_PUBLISHABLE_KEY: "k",
			}),
		).toBeNull();
		expect(
			readSupabaseEnv({
				VITE_SUPABASE_URL: "https://x",
				VITE_SUPABASE_PUBLISHABLE_KEY: "  ",
			}),
		).toBeNull();
	});
});

describe("getSupabase without config", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	it("returns null and reports not configured", async () => {
		vi.stubEnv("VITE_SUPABASE_URL", "");
		vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
		vi.resetModules();
		const mod = await import("./index");
		expect(mod.getSupabase()).toBeNull();
		expect(mod.isSupabaseConfigured()).toBe(false);
	});
});
