import { Title } from "@solidjs/meta";
import { useNavigate, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { AuthCard } from "@/components/AuthCard";
import { FormError } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { isAuthError, useAuth, useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import type { SelfServiceRole } from "@/lib/domain";
import { loginPath, postSignInPath } from "@/lib/landing";
import { paths } from "@/router";

const choices: { role: SelfServiceRole; title: string; text: string }[] = [
	{ role: "shipper", title: "Shipper", text: "Book loads by chat." },
	{ role: "driver", title: "Driver", text: "See your stops and pickup times." },
];

export default function Welcome() {
	const auth = useAuth();
	const session = useSession();
	const navigate = useNavigate();
	const [search] = useSearchParams<{ next?: string }>();
	const [role, setRole] = createSignal<SelfServiceRole | null>(null);
	const [pending, setPending] = createSignal(false);
	const [error, setError] = createSignal<string | null>(null);

	// Signed out: back to sign-in, then here again. Has a role: on to the app.
	const redirect = createMemo(() => {
		const s = session();
		if (!s) return loginPath(search.next ?? paths.welcome());
		return s.roles.length > 0 ? postSignInPath(s, search.next) : null;
	});
	createEffect(redirect, (path) => {
		if (path) navigate(path, { replace: true });
	});

	const submit = async () => {
		const chosen = role();
		if (!chosen || pending()) return;
		setPending(true);
		setError(null);
		try {
			await auth.chooseRole(chosen);
		} catch (e) {
			setError(
				isAuthError(e)
					? e.message
					: "Your choice wasn't saved. Please try again.",
			);
		}
		setPending(false);
	};

	const signOut = async () => {
		try {
			await auth.signOut();
		} catch (e) {
			setError(
				isAuthError(e) ? e.message : "Couldn't sign out. Please try again.",
			);
		}
	};

	return (
		<Show
			when={redirect() === null}
			fallback={
				<AuthCard title="Just a moment…">
					<Title>{pageTitle("Welcome")}</Title>
					<Spinner class="size-5" aria-label="Loading" />
				</AuthCard>
			}
		>
			<AuthCard
				title={`Welcome, ${session()?.displayName ?? ""}`}
				description="How will you use Waypoint?"
				footer={
					<Button
						type="button"
						variant="link"
						class="h-11 px-0 text-sm"
						onClick={signOut}
					>
						Not you? Sign out
					</Button>
				}
			>
				<Title>{pageTitle("Welcome")}</Title>
				<RadioGroup
					aria-label="How will you use Waypoint?"
					value={role() ?? ""}
					onValueChange={(v) => setRole(v as SelfServiceRole | null)}
					disabled={pending()}
				>
					<For each={choices}>
						{(c) => (
							<FieldLabel class="min-h-16 cursor-pointer border p-4 has-data-checked:border-primary has-data-checked:bg-primary/5">
								<Field orientation="horizontal" class="items-center">
									<div class="flex flex-1 flex-col gap-1">
										<span class="text-base font-semibold">{c.title}</span>
										<span class="text-sm text-muted-foreground">{c.text}</span>
									</div>
									<RadioGroupItem value={c.role} />
								</Field>
							</FieldLabel>
						)}
					</For>
				</RadioGroup>
				<Button
					type="button"
					class="h-11 w-full text-sm"
					disabled={!role() || pending()}
					aria-busy={pending() ? "true" : undefined}
					onClick={submit}
				>
					<Show when={pending()}>
						<Spinner class="size-4" aria-hidden="true" role="presentation" />
					</Show>
					{pending() ? "Saving…" : "Continue"}
				</Button>
				<FormError message={error()} />
				<p class="text-sm text-muted-foreground">
					You can choose once. Dispatchers are added by an admin.
				</p>
			</AuthCard>
		</Show>
	);
}
