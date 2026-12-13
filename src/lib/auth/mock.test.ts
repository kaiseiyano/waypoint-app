import { describe, expect, it, vi } from "vitest";
import type { Session } from "@/lib/domain";
import { isAuthError } from "./errors";
import {
	createMockAuth,
	demoDriverSession,
	demoShipperSession,
	MOCK_API_TOKENS,
	MOCK_STORAGE_KEY,
	newGoogleUserSession,
} from "./mock";

describe("mock auth", () => {
	it("starts signed out by default", async () => {
		const auth = createMockAuth(undefined, { latencyMs: 0 });
		expect(await auth.session()).toBeNull();
	});

	it("has one demo session per role", () => {
		expect(demoShipperSession).toMatchObject({
			role: "shipper",
			shipperId: "S-01",
		});
		expect(demoDriverSession).toMatchObject({
			role: "driver",
			driverId: "D-01",
		});
		expect(newGoogleUserSession.role).toBeNull();
	});

	it("signOut makes session() resolve to null", async () => {
		const auth = createMockAuth(demoDriverSession, { latencyMs: 0 });
		await auth.signOut();
		expect(await auth.session()).toBeNull();
	});

	it("notifies subscribers until they unsubscribe", async () => {
		const auth = createMockAuth(demoDriverSession, { latencyMs: 0 });
		const cb = vi.fn();
		const off = auth.onChange(cb);
		await auth.signOut();
		auth.setSession(demoDriverSession);
		expect(cb).toHaveBeenCalledTimes(2);
		off();
		auth.setSession(null);
		expect(cb).toHaveBeenCalledTimes(2);
	});

	it("returns copies", async () => {
		const auth = createMockAuth(demoDriverSession, { latencyMs: 0 });
		const a = await auth.session();
		a!.role = "shipper";
		a!.displayName = "changed";
		const b = await auth.session();
		expect(b).toEqual(demoDriverSession);
		expect(demoDriverSession.displayName).toBe("Demo driver");
	});
});

describe("mock auth: API token", () => {
	it("gives the backend's demo token for the session's role", async () => {
		expect(MOCK_API_TOKENS).toEqual({
			shipper: "shipper-demo",
			driver: "driver-demo",
		});
		const shipper = createMockAuth(demoShipperSession, { latencyMs: 0 });
		expect(await shipper.accessToken()).toBe("shipper-demo");
		const driver = createMockAuth(demoDriverSession, { latencyMs: 0 });
		expect(await driver.accessToken()).toBe("driver-demo");
	});

	it("gives none when signed out or before a role is chosen", async () => {
		expect(
			await createMockAuth(null, { latencyMs: 0 }).accessToken(),
		).toBeNull();
		const auth = createMockAuth(newGoogleUserSession, { latencyMs: 0 });
		expect(await auth.accessToken()).toBeNull();
		await auth.chooseRole("driver");
		expect(await auth.accessToken()).toBe("driver-demo");
		await auth.signOut();
		expect(await auth.accessToken()).toBeNull();
	});

	it("takes other tokens, as for the backend's second demo accounts", async () => {
		const auth = createMockAuth(demoShipperSession, {
			latencyMs: 0,
			apiTokens: { shipper: "shipper-2" },
		});
		expect(await auth.accessToken()).toBe("shipper-2");
	});
});

describe("mock auth: Google sign-in and profile", () => {
	const make = (initial: Session | null, googleSession?: Session) =>
		createMockAuth(initial, { latencyMs: 0, googleSession });

	it("signInWithGoogle signs in as googleSession and notifies once", async () => {
		const auth = make(null, newGoogleUserSession);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.signInWithGoogle("/driver");
		expect(cb).toHaveBeenCalledTimes(1);
		expect(await auth.session()).toEqual(newGoogleUserSession);
	});

	it("signInWithGoogle defaults to the new Google user and tolerates bad next", async () => {
		const auth = make(null);
		await auth.signInWithGoogle("//evil.com");
		expect(await auth.session()).toEqual(newGoogleUserSession);
	});

	it("chooseRole sets the single role and notifies once", async () => {
		const auth = make(newGoogleUserSession);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.chooseRole("driver");
		expect(cb).toHaveBeenCalledTimes(1);
		expect((await auth.session())?.role).toBe("driver");
	});

	it("chooseRole links the fixture id for the role", async () => {
		const d = make(newGoogleUserSession);
		await d.chooseRole("driver");
		expect(await d.session()).toMatchObject({
			role: "driver",
			driverId: "D-01",
		});
		const s = make(newGoogleUserSession);
		await s.chooseRole("shipper");
		const shipper = await s.session();
		expect(shipper).toMatchObject({ role: "shipper", shipperId: "S-01" });
		expect(shipper?.driverId).toBeUndefined();
	});

	it("chooseRole uses the roleLinks option", async () => {
		const auth = createMockAuth(newGoogleUserSession, {
			latencyMs: 0,
			roleLinks: { driverId: "D-77" },
		});
		await auth.chooseRole("driver");
		expect((await auth.session())?.driverId).toBe("D-77");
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
		expect((await auth.session())?.role).toBeNull();
	});

	it("chooseRole rejects with role_already_chosen", async () => {
		const auth = make(demoDriverSession);
		const cb = vi.fn();
		auth.onChange(cb);
		await expect(auth.chooseRole("driver")).rejects.toMatchObject({
			code: "role_already_chosen",
			message: "Your account already has a role.",
		});
		expect(cb).not.toHaveBeenCalled();
		expect((await auth.session())?.role).toBe("driver");
	});

	it("updateProfile applies only the given fields, trimmed, and notifies once", async () => {
		const auth = make(demoDriverSession);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.updateProfile({ displayName: "  Hana  " });
		let s = await auth.session();
		expect(s?.displayName).toBe("Hana");
		expect(s?.org).toBe(demoDriverSession.org);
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
		const auth = make(demoDriverSession);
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
		expect(newGoogleUserSession.role).toBeNull();
		expect(newGoogleUserSession.driverId).toBeUndefined();
		expect(newGoogleUserSession.displayName).toBe("New user");
	});
});

describe("mock auth: storage", () => {
	const store = () => {
		const data = new Map<string, string>();
		return {
			data,
			storage: {
				getItem: (k: string) => data.get(k) ?? null,
				setItem: (k: string, v: string) => void data.set(k, v),
				removeItem: (k: string) => void data.delete(k),
			} as unknown as Storage,
		};
	};

	it("saves changes and restores them in a new client", async () => {
		const { storage, data } = store();
		const a = createMockAuth(null, { latencyMs: 0, storage });
		await a.signInWithGoogle();
		await a.chooseRole("shipper");
		expect([...data.keys()]).toEqual([MOCK_STORAGE_KEY]);
		const b = createMockAuth(null, { latencyMs: 0, storage });
		expect(await b.session()).toMatchObject({
			role: "shipper",
			shipperId: "S-01",
		});
	});

	it("signOut clears the stored session", async () => {
		const { storage, data } = store();
		const a = createMockAuth(demoDriverSession, { latencyMs: 0, storage });
		await a.updateProfile({ org: "X" });
		expect(data.size).toBe(1);
		await a.signOut();
		expect(data.size).toBe(0);
		expect(
			await createMockAuth(null, { latencyMs: 0, storage }).session(),
		).toBeNull();
	});

	it("ignores unreadable stored data", async () => {
		const { storage, data } = store();
		data.set(MOCK_STORAGE_KEY, "{not json");
		const auth = createMockAuth(null, { latencyMs: 0, storage });
		expect(await auth.session()).toBeNull();
	});
});
