import type { JSX } from "@solidjs/web";
import { type AuthClient, AuthProvider, createAuthClient } from "@/lib/auth";
import { ApiProvider, createApi, type WaypointApi } from "@/lib/api";

/**
 * Wires the auth and data seams. Auth sits outside the API on purpose: the API
 * sends the signed-in user's token (and the mock reads the session). Tests pass in fakes.
 */
export function AppProviders(props: {
	api?: WaypointApi;
	auth?: AuthClient;
	children: JSX.Element;
}) {
	// Each client is created once, when the component body runs, and never swapped.
	// oxlint-disable-next-line solid/reactivity -- injected once, never swapped
	const auth = props.auth ?? createAuthClient();
	// oxlint-disable-next-line solid/reactivity -- injected once, never swapped
	const api = props.api ?? createApi(auth);
	return (
		<AuthProvider client={auth}>
			<ApiProvider api={api}>{props.children}</ApiProvider>
		</AuthProvider>
	);
}
