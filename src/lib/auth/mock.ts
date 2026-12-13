import type {
	DriverId,
	ProfilePatch,
	Role,
	Session,
	ShipperId,
} from "@/lib/domain";
import { AuthError } from "./errors";
import { safeNextPath } from "./next";
import type { AuthClient } from "./types";

/** Demo shipper. The id matches the shipper in the simulated fixtures. */
export const demoShipperSession: Session = {
	userId: "U-demo-shipper",
	displayName: "Demo shipper",
	org: "Demo farm",
	role: "shipper",
	shipperId: "S-01",
};

/** Demo driver. The id matches the simulated fixtures (T-112's driver). */
export const demoDriverSession: Session = {
	userId: "U-demo-driver",
	displayName: "Demo driver",
	org: "Demo carrier",
	role: "driver",
	driverId: "D-01",
};

/** A first-time Google user: signed in, no role chosen yet. */
export const newGoogleUserSession: Session = {
	userId: "U-new",
	displayName: "New user",
	email: "new.user@example.com",
	org: "",
	role: null,
};

/** The fixture ids the mock links when a role is chosen, so the area pages show data. */
export interface MockRoleLinks {
	driverId?: DriverId;
	shipperId?: ShipperId;
}

export const defaultRoleLinks: Required<MockRoleLinks> = {
	driverId: "D-01",
	shipperId: "S-01",
};

/**
 * The bearer token mock auth sends for each role. They match the demo accounts in
 * waypoint-backend's local.json ("shipper-demo" is S-01, "driver-demo" is D-01), so the
 * mock sign-in works against a locally run backend.
 */
export const MOCK_API_TOKENS: Readonly<Record<Role, string>> = {
	shipper: "shipper-demo",
	driver: "driver-demo",
};

/** The one key the mock uses in the optional `storage`. */
export const MOCK_STORAGE_KEY = "waypoint.mockSession";

export interface MockAuthOptions {
	latencyMs?: number;
	/** The session `signInWithGoogle` signs in as (default `newGoogleUserSession`). */
	googleSession?: Session;
	/** Fixture ids linked by `chooseRole` (default D-01 and S-01). */
	roleLinks?: MockRoleLinks;
	/** When given, the session is saved here and restored on creation (survives reloads). */
	storage?: Storage;
	/** API tokens by role (default MOCK_API_TOKENS). */
	apiTokens?: Partial<Record<Role, string>>;
}

function load(storage: Storage | undefined): Session | null | undefined {
	if (!storage) return undefined;
	try {
		const raw = storage.getItem(MOCK_STORAGE_KEY);
		return raw ? (JSON.parse(raw) as Session) : undefined;
	} catch {
		return undefined;
	}
}

/**
 * In-memory AuthClient with fixed latency, for the no-Supabase demo (starts signed out
 * by default). `setSession` is for tests and demo tooling, not part of the interface.
 */
export function createMockAuth(
	initial: Session | null = null,
	options?: MockAuthOptions,
): AuthClient & { setSession(s: Session | null): void } {
	const latencyMs = options?.latencyMs ?? 100;
	const googleSession = options?.googleSession ?? newGoogleUserSession;
	const links = { ...defaultRoleLinks, ...options?.roleLinks };
	const storage = options?.storage;
	const apiTokens = { ...MOCK_API_TOKENS, ...options?.apiTokens };
	const restored = load(storage);
	let current: Session | null =
		restored ?? (initial ? structuredClone(initial) : null);
	const subscribers = new Set<() => void>();

	const save = () => {
		if (!storage) return;
		try {
			if (current) storage.setItem(MOCK_STORAGE_KEY, JSON.stringify(current));
			else storage.removeItem(MOCK_STORAGE_KEY);
		} catch {
			// Storage full or blocked: the demo still works until reload.
		}
	};
	const notify = () => {
		save();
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
		chooseRole: async (role: Role) => {
			await delay();
			if (!current)
				throw new AuthError("not_signed_in", "Please sign in first.");
			if ((role as string) !== "shipper" && (role as string) !== "driver")
				throw new AuthError("invalid_role", "That role can't be chosen.");
			if (current.role)
				throw new AuthError(
					"role_already_chosen",
					"Your account already has a role.",
				);
			current.role = role;
			if (role === "driver") current.driverId = links.driverId;
			else current.shipperId = links.shipperId;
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
		accessToken: async () => (current?.role ? apiTokens[current.role] : null),
		setSession,
	};
}
