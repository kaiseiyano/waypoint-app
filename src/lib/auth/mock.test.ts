import { describe, expect, it, vi } from "vitest";
import { createMockAuth, demoSession } from "./mock";

describe("mock auth", () => {
	it("defaults to the demo session with all three roles", async () => {
		const auth = createMockAuth(undefined, { latencyMs: 0 });
		const s = await auth.session();
		expect(s).toEqual(demoSession);
		expect(s?.roles).toEqual(["dispatcher", "shipper", "driver"]);
	});

	it("signOut makes session() resolve to null", async () => {
		const auth = createMockAuth(demoSession, { latencyMs: 0 });
		await auth.signOut();
		expect(await auth.session()).toBeNull();
	});

	it("notifies subscribers until they unsubscribe", async () => {
		const auth = createMockAuth(demoSession, { latencyMs: 0 });
		const cb = vi.fn();
		const off = auth.onChange(cb);
		await auth.signOut();
		auth.setSession(demoSession);
		expect(cb).toHaveBeenCalledTimes(2);
		off();
		auth.setSession(null);
		expect(cb).toHaveBeenCalledTimes(2);
	});

	it("returns copies", async () => {
		const auth = createMockAuth(demoSession, { latencyMs: 0 });
		const a = await auth.session();
		a!.roles.push("driver");
		a!.displayName = "changed";
		const b = await auth.session();
		expect(b).toEqual(demoSession);
		expect(demoSession.displayName).toBe("Demo user");
	});
});
