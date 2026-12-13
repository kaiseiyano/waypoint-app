import type { ProfilePatch, SelfServiceRole, Session } from "@/lib/domain";

/**
 * Auth contract. Supabase (onAuthStateChange) and Firebase (onAuthStateChanged) both fit it.
 *
 * Every successful mutation (`signInWithGoogle` when it completes in place,
 * `chooseRole`, `updateProfile`, `signOut`) fires the `onChange` callbacks, so
 * `AuthProvider` reloads the session. Callers don't refresh by hand.
 *
 * Failures reject with `AuthError` (see `./errors`); its `message` is plain language.
 */
export interface AuthClient {
	/** The signed-in user's session, or null when signed out. `roles` is empty until a role is chosen. */
	session(): Promise<Session | null>;
	/** Calls back whenever the session may have changed; returns an unsubscribe function. */
	onChange(callback: () => void): () => void;
	/**
	 * Starts Google sign-in. `next` is where to land afterwards; implementations pass it
	 * through `safeNextPath`. A redirecting implementation (Supabase) may leave the page
	 * before the promise settles. Rejects with `AuthError("sign_in_failed")` when it cannot start.
	 */
	signInWithGoogle(next?: string): Promise<void>;
	/**
	 * Chooses the role, once, for a signed-in user with no roles. Rejects with `AuthError`
	 * codes `not_signed_in`, `role_already_chosen` or `invalid_role`.
	 */
	chooseRole(role: SelfServiceRole): Promise<void>;
	/** Updates the signed-in user's display name and/or org. Rejects with `not_signed_in`. */
	updateProfile(patch: ProfilePatch): Promise<void>;
	signOut(): Promise<void>;
}
