import { Title } from "@solidjs/meta";
import { useNavigate, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, Show } from "solid-js";
import { AuthCard } from "@/components/AuthCard";
import { FormError } from "@/components/FormError";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { Spinner } from "@/components/ui/spinner";
import { isAuthError, useAuth, useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import { postSignInPath } from "@/lib/landing";

export default function Login() {
	const auth = useAuth();
	const session = useSession();
	const navigate = useNavigate();
	const [search] = useSearchParams<{ next?: string }>();
	const [pending, setPending] = createSignal(false);
	const [error, setError] = createSignal<string | null>(null);

	// Where to go once signed in; null while signed out.
	const target = createMemo(() => {
		const s = session();
		return s ? postSignInPath(s, search.next) : null;
	});
	createEffect(target, (path) => {
		if (path) navigate(path, { replace: true });
	});

	const signIn = async () => {
		setPending(true);
		setError(null);
		try {
			await auth.signInWithGoogle(search.next);
		} catch (e) {
			setError(
				isAuthError(e) ? e.message : "Sign-in didn't start. Please try again.",
			);
			setPending(false);
		}
	};

	return (
		<Show
			when={target() === null}
			fallback={
				<AuthCard title="Signing you in…">
					<Title>{pageTitle("Sign in")}</Title>
					<Spinner class="size-5" aria-label="Signing you in" />
				</AuthCard>
			}
		>
			<AuthCard
				title="Sign in to Waypoint"
				description="Use your Google account to continue."
			>
				<Title>{pageTitle("Sign in")}</Title>
				<GoogleSignInButton pending={pending()} onClick={signIn} />
				<FormError message={error()} />
			</AuthCard>
		</Show>
	);
}
