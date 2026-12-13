import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase";
import { createAuthClient } from ".";

describe("createAuthClient", () => {
	it("uses the Supabase client when one is given", async () => {
		const getSession = vi.fn(async () => ({ data: { session: null } }));
		const fakeClient = {
			auth: {
				getSession,
				onAuthStateChange: () => ({
					data: { subscription: { unsubscribe() {} } },
				}),
			},
		} as unknown as SupabaseClient<Database>;
		const auth = createAuthClient(fakeClient);
		expect(await auth.session()).toBeNull();
		expect(getSession).toHaveBeenCalled();
	});

	it("falls back to a signed-out mock without a client", async () => {
		vi.spyOn(console, "info").mockImplementation(() => {});
		const auth = createAuthClient(null);
		expect(await auth.session()).toBeNull();
	});
});
