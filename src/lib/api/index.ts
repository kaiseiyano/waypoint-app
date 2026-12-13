import { isServer } from "@solidjs/web";
import type { AuthClient } from "@/lib/auth";
import { defaultFixtures } from "./fixtures";
import { createMockApi, type MockCaller } from "./mock";
import { createRestApi } from "./rest";
import type { WaypointApi } from "./types";

/** The API base URL from `VITE_API_URL`, or null when it is unset or empty. */
export function readApiUrl(
	env: { readonly VITE_API_URL?: string } = import.meta.env,
): string | null {
	return env.VITE_API_URL?.trim() || null;
}

let warned = false;

/**
 * THE DATA SWITCH. Picks the implementation:
 * - server (prerender): the mock with no caller, so the static shell never shows data;
 * - browser with `VITE_API_URL`: the REST client, sending `auth.accessToken()` as the bearer token;
 * - browser without it: the in-memory mock, which identifies the caller from the session.
 */
export function createApi(
	auth: AuthClient,
	apiUrl: string | null = readApiUrl(),
): WaypointApi {
	if (isServer) return createMockApi(defaultFixtures, { caller: () => null });
	if (apiUrl)
		return createRestApi({ baseUrl: apiUrl, token: () => auth.accessToken() });
	if (import.meta.env.DEV && !warned) {
		warned = true;
		console.info("VITE_API_URL is unset, so the mock API is in use.");
	}
	return createMockApi(defaultFixtures, {
		caller: async () => callerFromSession(await auth.session()),
	});
}

/** Mirror backend ownership for simulated data. The REST client sends only the bearer token. */
export function callerFromSession(
	session: Awaited<ReturnType<AuthClient["session"]>>,
): MockCaller | null {
	if (!session?.userId) return null;
	const personal = `user:${session.userId}`;
	if (session.role === "shipper")
		return { role: "shipper", shipperId: session.shipperId || personal };
	if (session.role === "driver")
		return { role: "driver", driverId: session.driverId || personal };
	return null;
}

export type { RequestOptions, SaveResult, WaypointApi } from "./types";
export { ApiError, isAccessError, isApiError, NotFoundError } from "./errors";
export type { ApiErrorCode } from "./errors";
export { ApiProvider, useApi } from "./context";
