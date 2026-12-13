import { isServer } from "@solidjs/web";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase, type Database } from "@/lib/supabase";
import { createMockAuth } from "./mock";
import { createSupabaseAuth } from "./supabase";
import type { AuthClient } from "./types";

let warned = false;

/**
 * THE AUTH SWITCH. Picks the implementation:
 * - server (prerender): a signed-out mock, so the static shell never shows the demo user;
 * - browser with Supabase env vars: `createSupabaseAuth`;
 * - browser without them: `createMockAuth()` (a no-Supabase demo that starts signed out and keeps the session in sessionStorage).
 * Tests inject `supabase` (a fake client, or null for the mock).
 */
export function createAuthClient(
	supabase: SupabaseClient<Database> | null = getSupabase(),
): AuthClient {
	if (isServer) return createMockAuth(null, { latencyMs: 0 });
	if (supabase) return createSupabaseAuth(supabase);
	if (import.meta.env.DEV && !warned) {
		warned = true;
		console.info(
			"Supabase env vars (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY) are unset, so mock auth is in use.",
		);
	}
	return createMockAuth(undefined, { storage: window.sessionStorage });
}

export type { AuthClient } from "./types";
export type { AuthErrorCode } from "./errors";
export { AuthError, isAuthError } from "./errors";
export { safeNextPath } from "./next";
export { AUTH_CALLBACK_PATH } from "./supabase";
export {
	AuthProvider,
	useAuth,
	useHasRole,
	useRole,
	useSession,
} from "./context";
