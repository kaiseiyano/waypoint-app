import type { JSX } from "@solidjs/web";
import { createContext, useContext } from "solid-js";
import type { WaypointApi } from "./types";

const ApiContext = createContext<WaypointApi | null>(null);

/** Makes `props.api` available to every data hook below it. The api is fixed for the provider's lifetime. */
export function ApiProvider(props: {
	api: WaypointApi;
	children: JSX.Element;
}) {
	// oxlint-disable-next-line solid/reactivity -- the api is injected once and never swapped
	return <ApiContext value={props.api}>{props.children}</ApiContext>;
}

/** The current api. Throws if used outside ApiProvider. */
export function useApi(): WaypointApi {
	const api = useContext(ApiContext);
	if (!api) throw new Error("useApi() must be used inside <ApiProvider>");
	return api;
}
