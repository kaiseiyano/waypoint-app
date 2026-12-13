import type { ProfilePatch, SelfServiceRole, Session } from "@/lib/domain";
import { AuthError } from "./errors";
import { safeNextPath } from "./next";
import type { AuthClient } from "./types";

/** Demo session with every role. ids match the simulated fixtures (T-112's driver, the chat thread). */
export const demoSession: Session = {
	userId: "U-demo",
	displayName: "Demo user",
	org: "Demo carrier",
	roles: ["dispatcher", "shipper", "driver"],
	driverId: "D-01",
	shipperId: "S-01",
};

/** A first-time Google user: signed in, no role chosen yet. For tests and later steps. */
export const newGoogleUserSession: Session = {
	userId: "U-new",
	displayName: "New user",
	email: "new.user@example.com",
	org: "",
	roles: [],
};

/**
 * In-memory AuthClient with fixed latency. `setSession` is for tests and demo tooling, not part of the interface.
 * `googleSession` is the session `signInWithGoogle` signs in as (default `demoSession`).
 */
export function createMockAuth(
	initial: Session | null = demoSession,
	options?: { latencyMs?: number; googleSession?: Session },
): AuthClient & { setSession(s: Session | null): void } {
	const latencyMs = options?.latencyMs ?? 100;
	const googleSession = options?.googleSession ?? demoSession;
	let current: Session | null = initial ? structuredClone(initial) : null;
	const subscribers = new Set<() => void>();

	const notify = () => {
		for (const cb of subscribers) cb();
	};
	const setSession = (s: Session | null) => {
		current = s ? structuredClone(s) : null;
		notify();
	};
	const delay = () => new Promise<void>((r) => setTimeout(r, latencyMs));

	return {
		session: async () => {
			await delay();
			return current ? structuredClone(current) : null;
		},
		onChange: (callback) => {
			subscribers.add(callback);
			return () => {
				subscribers.delete(callback);
			};
		},
		signInWithGoogle: async (next) => {
			safeNextPath(next); // validated only; the mock does not navigate
			await delay();
			setSession(googleSession);
		},
		chooseRole: async (role: SelfServiceRole) => {
			await delay();
			if (!current)
				throw new AuthError("not_signed_in", "Please sign in first.");
			if ((role as string) !== "shipper" && (role as string) !== "driver")
				throw new AuthError("invalid_role", "That role can't be chosen.");
			if (current.roles.length > 0)
				throw new AuthError(
					"role_already_chosen",
					"Your account already has a role.",
				);
			current.roles = [role];
			notify();
		},
		updateProfile: async (patch: ProfilePatch) => {
			await delay();
			if (!current)
				throw new AuthError("not_signed_in", "Please sign in first.");
			if (patch.displayName !== undefined)
				current.displayName = patch.displayName.trim();
			if (patch.org !== undefined) current.org = patch.org.trim();
			notify();
		},
		signOut: async () => {
			await delay();
			setSession(null);
		},
		setSession,
	};
}
