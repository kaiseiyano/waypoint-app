import type { SupabaseClient, User } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase";
import { isAuthError } from "./errors";
import { AUTH_CALLBACK_PATH, createSupabaseAuth, toSession } from "./supabase";

type Row = Record<string, unknown> | null;
type Err = { code?: string; message: string } | null;

function makeUser(over: Partial<User> = {}): User {
	return {
		id: "u1",
		email: "taro.yamada@example.com",
		user_metadata: {},
		app_metadata: {},
		aud: "authenticated",
		created_at: "",
		...over,
	} as User;
}

function fake(
	opts: {
		user?: User | null;
		profile?: Row;
		access?: Row;
		queryError?: Err;
		oauthError?: Err;
		rpcError?: Err;
		updateError?: Err;
		signOutError?: Err;
	} = {},
) {
	const user = opts.user === undefined ? makeUser() : opts.user;
	let listener: ((event: string, session: unknown) => void) | undefined;
	const calls = {
		oauth: vi.fn(),
		rpc: vi.fn(),
		update: vi.fn(),
		updateEq: vi.fn(),
		signOut: vi.fn(),
		onAuthStateChange: vi.fn(),
	};
	const client = {
		auth: {
			getSession: async () => ({
				data: {
					session: user ? { user, access_token: `jwt-for-${user.id}` } : null,
				},
				error: null,
			}),
			onAuthStateChange: (cb: typeof listener) => {
				calls.onAuthStateChange();
				listener = cb;
				return { data: { subscription: { unsubscribe() {} } } };
			},
			signInWithOAuth: async (arg: unknown) => {
				calls.oauth(arg);
				return { error: opts.oauthError ?? null };
			},
			signOut: async () => {
				calls.signOut();
				return { error: opts.signOutError ?? null };
			},
		},
		from: (table: string) => ({
			select: () => ({
				eq: () => ({
					maybeSingle: async () => ({
						data:
							table === "profiles"
								? (opts.profile ?? null)
								: (opts.access ?? null),
						error: opts.queryError ?? null,
					}),
				}),
			}),
			update: (patch: unknown) => {
				calls.update(table, patch);
				return {
					eq: async (col: string, val: unknown) => {
						calls.updateEq(col, val);
						return { error: opts.updateError ?? null };
					},
				};
			},
		}),
		rpc: async (fn: string, args: unknown) => {
			calls.rpc(fn, args);
			return { error: opts.rpcError ?? null };
		},
	};
	return {
		client: client as unknown as SupabaseClient<Database>,
		calls,
		emit: (event: string, id: string | null = "u1") =>
			listener?.(event, id ? { user: { id } } : null),
	};
}

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
});

describe("toSession", () => {
	it("maps full rows", () => {
		const user = makeUser({
			user_metadata: {
				full_name: "Google Name",
				avatar_url: "https://a/x.png",
			},
		});
		expect(
			toSession(
				user,
				{ display_name: "Taro", org: "Yamada Farm" },
				{ roles: ["driver"], driver_id: "D-02", shipper_id: null },
			),
		).toEqual({
			userId: "u1",
			displayName: "Taro",
			email: "taro.yamada@example.com",
			avatarUrl: "https://a/x.png",
			org: "Yamada Farm",
			role: "driver",
			driverId: "D-02",
		});
	});

	it("handles missing rows and omits null links", () => {
		const s = toSession(makeUser(), null, null);
		expect(s.org).toBe("");
		expect(s.role).toBeNull();
		expect("driverId" in s).toBe(false);
		expect("shipperId" in s).toBe(false);
		expect("avatarUrl" in s).toBe(false);
	});

	it("ignores 'dispatcher' and takes the first driver or shipper entry", () => {
		const row = (roles: ("dispatcher" | "driver" | "shipper")[]) => ({
			roles,
			driver_id: null,
			shipper_id: null,
		});
		expect(toSession(makeUser(), null, row(["dispatcher"])).role).toBeNull();
		expect(
			toSession(makeUser(), null, row(["dispatcher", "shipper", "driver"]))
				.role,
		).toBe("shipper");
		expect(toSession(makeUser(), null, row([])).role).toBeNull();
	});

	it("falls back for an empty display name", () => {
		const profile = { display_name: "", org: "" };
		expect(
			toSession(
				makeUser({ user_metadata: { full_name: "Full" } }),
				profile,
				null,
			).displayName,
		).toBe("Full");
		expect(
			toSession(makeUser({ user_metadata: { name: "Nm" } }), profile, null)
				.displayName,
		).toBe("Nm");
		expect(toSession(makeUser(), profile, null).displayName).toBe(
			"taro.yamada",
		);
		expect(
			toSession(makeUser({ email: undefined }), profile, null).displayName,
		).toBe("");
	});

	it("uses picture when avatar_url is absent", () => {
		const user = makeUser({ user_metadata: { picture: "https://p/y.png" } });
		expect(toSession(user, null, null).avatarUrl).toBe("https://p/y.png");
	});
});

describe("session()", () => {
	it("is null without a session", async () => {
		const f = fake({ user: null });
		expect(await createSupabaseAuth(f.client).session()).toBeNull();
	});

	it("loads profile and access", async () => {
		const f = fake({
			profile: { display_name: "Taro", org: "Farm" },
			access: { roles: ["shipper"], driver_id: null, shipper_id: "S-09" },
		});
		expect(await createSupabaseAuth(f.client).session()).toMatchObject({
			userId: "u1",
			displayName: "Taro",
			org: "Farm",
			role: "shipper",
			shipperId: "S-09",
		});
	});

	it("rejects with a plain AuthError on a query error", async () => {
		const f = fake({ queryError: { message: "boom" } });
		const err = await createSupabaseAuth(f.client)
			.session()
			.catch((e) => e);
		expect(isAuthError(err)).toBe(true);
		expect(err.code).toBe("unknown");
		expect(err.message).toBe("We couldn't load your account. Try again.");
	});
});

describe("accessToken()", () => {
	it("is the Supabase session's access token, for the API's bearer header", async () => {
		expect(await createSupabaseAuth(fake().client).accessToken()).toBe(
			"jwt-for-u1",
		);
	});

	it("is null without a session", async () => {
		expect(
			await createSupabaseAuth(fake({ user: null }).client).accessToken(),
		).toBeNull();
	});
});

describe("onChange", () => {
	it("subscribes to Supabase once and defers notification", () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		const cb = vi.fn();
		auth.onChange(cb);
		auth.onChange(() => {});
		expect(f.calls.onAuthStateChange).toHaveBeenCalledTimes(1);
		f.emit("SIGNED_OUT", null);
		expect(cb).not.toHaveBeenCalled();
		vi.runAllTimers();
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it("ignores INITIAL_SESSION and TOKEN_REFRESHED", () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		const cb = vi.fn();
		auth.onChange(cb);
		f.emit("INITIAL_SESSION");
		f.emit("TOKEN_REFRESHED");
		vi.runAllTimers();
		expect(cb).not.toHaveBeenCalled();
	});

	it("dedupes SIGNED_IN per user", () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		const cb = vi.fn();
		auth.onChange(cb);
		f.emit("SIGNED_IN", "u1");
		f.emit("SIGNED_IN", "u1");
		vi.runAllTimers();
		expect(cb).toHaveBeenCalledTimes(1);
		f.emit("SIGNED_IN", "u2");
		vi.runAllTimers();
		expect(cb).toHaveBeenCalledTimes(2);
	});

	it("does not notify SIGNED_IN for the user session() already saw", async () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		await auth.session();
		const cb = vi.fn();
		auth.onChange(cb);
		f.emit("SIGNED_IN", "u1");
		vi.runAllTimers();
		expect(cb).not.toHaveBeenCalled();
	});

	it("always notifies SIGNED_OUT and USER_UPDATED, and unsubscribes", () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		const cb = vi.fn();
		const off = auth.onChange(cb);
		f.emit("USER_UPDATED");
		f.emit("SIGNED_OUT", null);
		f.emit("SIGNED_OUT", null);
		vi.runAllTimers();
		expect(cb).toHaveBeenCalledTimes(3);
		off();
		f.emit("SIGNED_OUT", null);
		vi.runAllTimers();
		expect(cb).toHaveBeenCalledTimes(3);
	});
});

describe("signInWithGoogle", () => {
	it("redirects to the callback with a sanitised next", async () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		await auth.signInWithGoogle("//evil.com");
		await auth.signInWithGoogle("/driver/trip?x=1");
		const [first, second] = f.calls.oauth.mock.calls.map((c) => c[0]);
		expect(first).toEqual({
			provider: "google",
			options: {
				redirectTo: `${window.location.origin}${AUTH_CALLBACK_PATH}?next=%2F`,
				queryParams: { prompt: "select_account" },
			},
		});
		expect(second.options.redirectTo).toBe(
			`${window.location.origin}/auth/callback?next=${encodeURIComponent("/driver/trip?x=1")}`,
		);
	});

	it("maps a start failure to sign_in_failed", async () => {
		const f = fake({ oauthError: { message: "no" } });
		const err = await createSupabaseAuth(f.client)
			.signInWithGoogle()
			.catch((e) => e);
		expect(err.code).toBe("sign_in_failed");
	});
});

describe("chooseRole", () => {
	it("calls the RPC and notifies once", async () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.chooseRole("driver");
		expect(f.calls.rpc).toHaveBeenCalledWith("choose_role", {
			chosen: "driver",
		});
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it("maps errors", async () => {
		const out = fake({ user: null });
		expect(
			(
				await createSupabaseAuth(out.client)
					.chooseRole("driver")
					.catch((e) => e)
			).code,
		).toBe("not_signed_in");

		const f = fake();
		expect(
			(
				await createSupabaseAuth(f.client)
					.chooseRole("dispatcher" as "driver")
					.catch((e) => e)
			).code,
		).toBe("invalid_role");
		expect(f.calls.rpc).not.toHaveBeenCalled();

		const dup = fake({ rpcError: { code: "P0001", message: "x" } });
		const cb = vi.fn();
		const dupAuth = createSupabaseAuth(dup.client);
		dupAuth.onChange(cb);
		const err = await dupAuth.chooseRole("shipper").catch((e) => e);
		expect(err.code).toBe("role_already_chosen");
		expect(err.message).toBe("Your account already has a role.");
		expect(cb).not.toHaveBeenCalled();

		const other = fake({ rpcError: { code: "42501", message: "x" } });
		expect(
			(
				await createSupabaseAuth(other.client)
					.chooseRole("shipper")
					.catch((e) => e)
			).code,
		).toBe("unknown");
	});
});

describe("updateProfile", () => {
	it("updates only provided fields, trimmed, and notifies once", async () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.updateProfile({ org: "  Farm  " });
		expect(f.calls.update).toHaveBeenCalledWith("profiles", { org: "Farm" });
		expect(f.calls.updateEq).toHaveBeenCalledWith("id", "u1");
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it("makes no request for an empty patch", async () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.updateProfile({});
		expect(f.calls.update).not.toHaveBeenCalled();
		expect(cb).not.toHaveBeenCalled();
	});

	it("maps errors", async () => {
		const out = fake({ user: null });
		expect(
			(
				await createSupabaseAuth(out.client)
					.updateProfile({ org: "a" })
					.catch((e) => e)
			).code,
		).toBe("not_signed_in");
		const bad = fake({ updateError: { message: "x" } });
		const err = await createSupabaseAuth(bad.client)
			.updateProfile({ org: "a" })
			.catch((e) => e);
		expect(err.code).toBe("unknown");
		expect(err.message).toBe("We couldn't save your profile. Try again.");
	});
});

describe("signOut", () => {
	it("signs out without notifying itself", async () => {
		const f = fake();
		const auth = createSupabaseAuth(f.client);
		const cb = vi.fn();
		auth.onChange(cb);
		await auth.signOut();
		vi.runAllTimers();
		expect(f.calls.signOut).toHaveBeenCalled();
		expect(cb).not.toHaveBeenCalled();
		f.emit("SIGNED_OUT", null); // the event is what notifies
		vi.runAllTimers();
		expect(cb).toHaveBeenCalledTimes(1);
	});

	it("maps an error", async () => {
		const f = fake({ signOutError: { message: "x" } });
		const err = await createSupabaseAuth(f.client)
			.signOut()
			.catch((e) => e);
		expect(err.code).toBe("unknown");
	});
});
