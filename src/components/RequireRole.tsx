import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { useHasRole } from "@/lib/auth";
import type { Role } from "@/lib/domain";
import { paths } from "@/router";

/**
 * Renders the children only when the session has the role. Reads the session
 * under the parent's `<Loading>`.
 */
export function RequireRole(props: { role: Role; children: JSX.Element }) {
	const allowed = useHasRole(() => props.role);
	return (
		<Show
			when={allowed()}
			fallback={
				// With real auth, this fallback becomes a redirect to the sign-in page.
				<div class="px-4 py-12">
					<p class="text-muted-foreground">
						You don't have access to this view.
					</p>
					<a
						class="font-semibold text-primary underline underline-offset-4"
						href={paths()}
					>
						Back to home
					</a>
				</div>
			}
		>
			{props.children}
		</Show>
	);
}
