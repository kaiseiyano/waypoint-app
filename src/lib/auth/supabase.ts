import type { Session as SupabaseSession, User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProfilePatch, Role, Session } from "@/lib/domain";
import type { Database } from "@/lib/supabase";
import { AuthError } from "./errors";
import { safeNextPath } from "./next";
import type { AuthClient } from "./types";

/** Where Google sign-in returns to. The callback page reads `?next=` and redirects. */
export const AUTH_CALLBACK_PATH = "/auth/callback";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type AccessRow = Database["public"]["Tables"]["user_access"]["Row"];

const NOT_SIGNED_IN = "Please sign in first.";

function metaString(user: User, key: string): string | undefined {
	const value = user.user_metadata?.[key];
	return typeof value === "string" && value ? value : undefined;
}

/**
 * Pure mapping from the auth user and the two rows to the app's `Session`. This is the
 * one place the stored `roles` array becomes a single `role`: the first driver or
 * shipper entry (a leftover 'dispatcher' means no role).
 */
export function toSession(
	user: User,
	profile: Pick<ProfileRow, "display_name" | "org"> | null,
	access: Pick<AccessRow, "roles" | "driver_id" | "shipper_id"> | null,
): Session {
	const displayName =
		profile?.display_name ||
		metaString(user, "full_name") ||
		metaString(user, "name") ||
		user.email?.split("@")[0] ||
		"";
	const session: Session = {
		userId: user.id,
		displayName,
		org: profile?.org ?? "",
		role:
			access?.roles.find((r): r is Role => r === "driver" || r === "shipper") ??
			null,
	};
	if (user.email) session.email = user.email;
	const avatarUrl =
		metaString(user, "avatar_url") || metaString(user, "picture");
	if (avatarUrl) session.avatarUrl = avatarUrl;
	if (access?.driver_id) session.driverId = access.driver_id;
	if (access?.shipper_id) session.shipperId = access.shipper_id;
	return session;
}

export function createSupabaseAuth(
	supabase: SupabaseClient<Database>,
): AuthClient {
	const subscribers = new Set<() => void>();
	// undefined = nothing seen yet; null = seen signed out.
	let lastUserId: string | null | undefined;

	const notify = () => {
		for (const cb of subscribers) cb();
	};

	// Subscribed once for the life of the client. Never call Supabase inside this
	// callback (supabase-js deadlocks), so forward on a later tick.
	supabase.auth.onAuthStateChange((event, session) => {
		switch (event) {
			case "SIGNED_IN": {
				const id = session?.user.id ?? null;
				if (id === lastUserId) return; // re-emitted for the same user (tab focus)
				lastUserId = id;
				break;
			}
			case "SIGNED_OUT":
				lastUserId = null;
				break;
			case "USER_UPDATED":
				break;
			default:
				return; // INITIAL_SESSION, TOKEN_REFRESHED, ...
		}
		setTimeout(notify, 0);
	});

	const currentSession = async (): Promise<SupabaseSession | null> => {
		const { data } = await supabase.auth.getSession();
		return data.session;
	};

	const unknown = (message: string, cause: unknown) =>
		new AuthError("unknown", message, { cause });

	return {
		async session() {
			// getSession reads local storage and waits for the client's own init
			// (including the PKCE ?code= exchange). It doesn't re-verify the token with
			// the server, which is fine for UI: row level security guards the data.
			const current = await currentSession();
			if (!current) {
				lastUserId = null;
				return null;
			}
			const user = current.user;
			lastUserId = user.id;
			const [profile, access] = await Promise.all([
				supabase
					.from("profiles")
					.select("display_name, org")
					.eq("id", user.id)
					.maybeSingle(),
				supabase
					.from("user_access")
					.select("roles, driver_id, shipper_id")
					.eq("user_id", user.id)
					.maybeSingle(),
			]);
			const error = profile.error ?? access.error;
			if (error)
				throw unknown("We couldn't load your account. Try again.", error);
			return toSession(user, profile.data, access.data);
		},

		onChange(callback) {
			subscribers.add(callback);
			return () => {
				subscribers.delete(callback);
			};
		},

		async signInWithGoogle(next) {
			const redirectTo = `${window.location.origin}${AUTH_CALLBACK_PATH}?next=${encodeURIComponent(safeNextPath(next))}`;
			const { error } = await supabase.auth.signInWithOAuth({
				provider: "google",
				options: { redirectTo, queryParams: { prompt: "select_account" } },
			});
			if (error)
				throw new AuthError(
					"sign_in_failed",
					"Couldn't start Google sign-in. Try again.",
					{ cause: error },
				);
			// The page redirects away; nothing to notify.
		},

		async chooseRole(role: Role) {
			if (!(await currentSession()))
				throw new AuthError("not_signed_in", NOT_SIGNED_IN);
			if ((role as string) !== "shipper" && (role as string) !== "driver")
				throw new AuthError("invalid_role", "That role can't be chosen.");
			const { error } = await supabase.rpc("choose_role", { chosen: role });
			if (error) {
				if (error.code === "P0001")
					throw new AuthError(
						"role_already_chosen",
						"Your account already has a role.",
						{ cause: error },
					);
				throw unknown("We couldn't save your role. Try again.", error);
			}
			notify(); // no auth event fires for this
		},

		async updateProfile(patch: ProfilePatch) {
			const current = await currentSession();
			if (!current) throw new AuthError("not_signed_in", NOT_SIGNED_IN);
			const update: Database["public"]["Tables"]["profiles"]["Update"] = {};
			if (patch.displayName !== undefined)
				update.display_name = patch.displayName.trim();
			if (patch.org !== undefined) update.org = patch.org.trim();
			if (Object.keys(update).length === 0) return;
			const { error } = await supabase
				.from("profiles")
				.update(update)
				.eq("id", current.user.id);
			if (error)
				throw unknown("We couldn't save your profile. Try again.", error);
			notify();
		},

		async signOut() {
			const { error } = await supabase.auth.signOut();
			if (error) throw unknown("We couldn't sign you out. Try again.", error);
			// The SIGNED_OUT event notifies.
		},

		async accessToken() {
			// supabase-js refreshes an expiring token inside getSession.
			return (await currentSession())?.access_token ?? null;
		},
	};
}
