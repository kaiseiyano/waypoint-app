import type { JSX } from "@solidjs/web";
import {
	createContext,
	createMemo,
	onSettled,
	refresh,
	useContext,
} from "solid-js";
import type { Role, Session } from "@/lib/domain";
import type { AuthClient } from "./types";

interface AuthValue {
	client: AuthClient;
	session: () => Session | null;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Makes the session available below it. The client is fixed for the provider's lifetime. */
export function AuthProvider(props: {
	client: AuthClient;
	children: JSX.Element;
}) {
	// oxlint-disable-next-line solid/reactivity -- the client is injected once and never swapped
	const client = props.client;
	const session = createMemo(() => client.session());

	// Browser only (the build prerenders): re-ask the client whenever it says the session changed.
	const resync = () => {
		refresh(session);
	};
	onSettled(() => client.onChange(resync));

	return (
		<AuthContext value={{ client, session }}>{props.children}</AuthContext>
	);
}

function useAuthValue(): AuthValue {
	const value = useContext(AuthContext);
	if (!value)
		throw new Error(
			"Auth hooks (useSession, useAuth, useHasRole) must be used inside <AuthProvider>",
		);
	return value;
}

/** The session accessor. Read it under `<Loading>`. */
export function useSession(): () => Session | null {
	return useAuthValue().session;
}

/** The auth client, e.g. for a sign-out button. */
export function useAuth(): AuthClient {
	return useAuthValue().client;
}

/** The current session's role, or null (signed out, or not chosen yet). */
export function useRole(): () => Role | null {
	const session = useSession();
	return createMemo(() => session()?.role ?? null);
}

/** True when the current session has the role. */
export function useHasRole(role: () => Role): () => boolean {
	const session = useSession();
	return createMemo(() => session()?.role === role());
}
