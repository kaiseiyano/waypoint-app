import { describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/domain";
import { isAuthError } from "./errors";
import { createMockAuth, demoSession, newGoogleUserSession } from "./mock";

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

describe("mock auth: Google sign-in and profile", () => {
	const make = (initial: Session | null, googleSession?: Session) =>
		createMockAuth(initial, { latencyMs: 0, googleSession });

	it("signInWithGoogle signs in as googleSession and notifies once", async () => {
		const auth = make(null, newGoogleUserSession);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.signInWithGoogle("/dispatch");
		expect(cb).toHaveBeenCalledTimes(1);
		expect(await auth.session()).toEqual(newGoogleUserSession);
	});

	it("signInWithGoogle defaults to the demo session and tolerates bad next", async () => {
		const auth = make(null);
		await auth.signInWithGoogle("//evil.com");
		expect(await auth.session()).toEqual(demoSession);
	});

	it("chooseRole sets the single role and notifies once", async () => {
		const auth = make(newGoogleUserSession);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.chooseRole("driver");
		expect(cb).toHaveBeenCalledTimes(1);
		expect((await auth.session())?.roles).toEqual(["driver"]);
	});

	it("chooseRole rejects with not_signed_in", async () => {
		const auth = make(null);
		const cb = vi.fn();
		auth.onChange(cb);
		await expect(auth.chooseRole("shipper")).rejects.toMatchObject({
			name: "AuthError",
			code: "not_signed_in",
		});
		expect(cb).not.toHaveBeenCalled();
	});

	it("chooseRole rejects with invalid_role", async () => {
		const auth = make(newGoogleUserSession);
		const bad = await auth
			.chooseRole("dispatcher" as never)
			.catch((e: unknown) => e);
		expect(isAuthError(bad) && bad.code).toBe("invalid_role");
		expect((await auth.session())?.roles).toEqual([]);
	});

	it("chooseRole rejects with role_already_chosen", async () => {
		const auth = make(demoSession);
		const cb = vi.fn();
		auth.onChange(cb);
		await expect(auth.chooseRole("driver")).rejects.toMatchObject({
			code: "role_already_chosen",
			message: "Your account already has a role.",
		});
		expect(cb).not.toHaveBeenCalled();
		expect((await auth.session())?.roles).toEqual(demoSession.roles);
	});

	it("updateProfile applies only the given fields, trimmed, and notifies once", async () => {
		const auth = make(demoSession);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.updateProfile({ displayName: "  Hana  " });
		let s = await auth.session();
		expect(s?.displayName).toBe("Hana");
		expect(s?.org).toBe(demoSession.org);
		await auth.updateProfile({ org: " Farm Co " });
		s = await auth.session();
		expect(s?.displayName).toBe("Hana");
		expect(s?.org).toBe("Farm Co");
		expect(cb).toHaveBeenCalledTimes(2);
	});

	it("updateProfile rejects with not_signed_in", async () => {
		const auth = make(null);
		await expect(auth.updateProfile({ org: "x" })).rejects.toMatchObject({
			code: "not_signed_in",
		});
	});

	it("signOut notifies exactly once", async () => {
		const auth = make(demoSession);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.signOut();
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it("does not share state with the fixtures", async () => {
		const auth = make(null, newGoogleUserSession);
		await auth.signInWithGoogle();
		await auth.chooseRole("shipper");
		await auth.updateProfile({ displayName: "Changed" });
		expect(newGoogleUserSession.roles).toEqual([]);
		expect(newGoogleUserSession.displayName).toBe("New user");
	});
});
