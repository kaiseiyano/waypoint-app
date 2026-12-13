import type { JSX } from "@solidjs/web";
import { useLocation, useNavigate } from "@solidjs/router";
import { createEffect, createMemo, Match, Switch } from "solid-js";
import { Spinner } from "@/components/ui/spinner";
import { useSession } from "@/lib/auth";
import type { Role } from "@/lib/domain";
import { homePathFor, loginPath, welcomePath } from "@/lib/landing";
import { roleLabel } from "@/lib/view";

/**
 * Renders the children only when the session has the role (or any role, when
 * `role` is omitted). Signed out goes to
 * sign-in and a user without a role to the welcome page, both coming back here
 * afterwards. The other role sees a plain message. Reads the session under the
 * parent's `<Loading>`.
 */
export function RequireRole(props: { role?: Role; children: JSX.Element }) {
	const session = useSession();
	const location = useLocation();
	const navigate = useNavigate();

	const redirect = createMemo(() => {
		const s = session();
		const here = `${location.pathname}${location.search}`;
		if (!s) return loginPath(here);
		return s.role ? null : welcomePath(here);
	});
	createEffect(redirect, (path) => {
		if (path) navigate(path, { replace: true });
	});

	return (
		<Switch>
			<Match when={redirect()}>
				<div class="flex justify-center px-4 py-12">
					<Spinner class="size-5" aria-label="Loading" />
				</div>
			</Match>
			<Match
				when={props.role ? session()?.role === props.role : !!session()?.role}
			>
				{props.children}
			</Match>
			<Match when={props.role && session()}>
				{(s) => (
					<div class="flex flex-col gap-2 px-4 py-12">
						<p class="text-lg font-semibold">
							This page is for {roleLabel[props.role!].plural}.
						</p>
						<p class="text-muted-foreground">
							You're signed in as a{" "}
							{s().role ? roleLabel[s().role as Role].singular : ""}.
						</p>
						<a
							class="font-semibold text-primary underline underline-offset-4"
							href={homePathFor(s())}
						>
							Go to your page
						</a>
					</div>
				)}
			</Match>
		</Switch>
	);
}
