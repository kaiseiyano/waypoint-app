import { createMockAuth } from "./mock";
import type { AuthClient } from "./types";

// THIS IS THE ONE LINE TO CHANGE when real auth arrives (Supabase or Firebase).
export function createAuthClient(): AuthClient {
	return createMockAuth();
}

export type { AuthClient } from "./types";
export type { AuthErrorCode } from "./errors";
export { AuthError, isAuthError } from "./errors";
export { safeNextPath } from "./next";
export { AuthProvider, useAuth, useHasRole, useSession } from "./context";
