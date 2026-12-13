import { Title } from "@solidjs/meta";
import { useNavigate, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, Show } from "solid-js";
import { AuthCard } from "@/components/AuthCard";
import { buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import { loginPath, postSignInPath } from "@/lib/landing";
import { cn } from "@/lib/utils";

export default function AuthCallback() {
	const session = useSession();
	const navigate = useNavigate();
	const [search] = useSearchParams<{
		next?: string;
		error?: string;
		error_description?: string;
	}>();

	const failed = createMemo(() => !!search.error || !!search.error_description);
	const target = createMemo(() => {
		const s = session();
		return s && !failed() ? postSignInPath(s, search.next) : null;
	});
	createEffect(target, (path) => {
		if (path) navigate(path, { replace: true });
	});

	// Fixed text only: error_description comes from the URL, so showing it would let
	// anyone put their own words on this page with a crafted link.
	const description = () =>
		!failed()
			? "Sign-in didn't finish. Try again."
			: search.error === "access_denied"
				? "Google sign-in was cancelled."
				: "Google sign-in failed. Try again.";

	return (
		<>
			<Show
				when={failed() || !session()}
				fallback={
					<AuthCard title="Signing you in…">
						<Title>{pageTitle("Signing in")}</Title>
						<Spinner class="size-5" aria-label="Signing you in" />
					</AuthCard>
				}
			>
				<AuthCard title="Sign-in didn't finish" description={description()}>
					<Title>{pageTitle("Sign-in didn't finish")}</Title>
					<a
						href={loginPath(search.next)}
						class={cn(buttonVariants(), "h-11 text-sm")}
					>
						Try again
					</a>
				</AuthCard>
			</Show>
		</>
	);
}
