import type { Session } from "@/lib/domain";

/**
 * Auth contract. Supabase (onAuthStateChange) and Firebase (onAuthStateChanged) both fit it.
 *
 * `signIn` is left out on purpose: sign-in methods are provider-specific
 * (magic link, OAuth, password) and arrive with the sign-in page.
 */
export interface AuthClient {
	/** The signed-in user's session, or null when signed out. */
	session(): Promise<Session | null>;
	/** Calls back whenever the session may have changed; returns an unsubscribe function. */
	onChange(callback: () => void): () => void;
	signOut(): Promise<void>;
}
