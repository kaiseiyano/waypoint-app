import { Title } from "@solidjs/meta";
import { createMemo, createSignal, Show } from "solid-js";
import { toast } from "solid-sonner";
import { AreaLayout } from "@/components/AreaLayout";
import { FormError } from "@/components/FormError";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { isAuthError, useAuth, useSession } from "@/lib/auth";
import { PROFILE_NAME_MAX, PROFILE_ORG_MAX, pageTitle } from "@/lib/constants";
import type { ProfilePatch, Session } from "@/lib/domain";
import { roleTitle } from "@/lib/view";

const SAVE_FAILED = "Your changes weren't saved. Please try again.";
const NOT_LINKED =
	"Not linked yet. An admin links your account to your driver or shipper record.";

/** "Linked to driver D-01", or the not-linked sentence. Only the user's own role counts. */
function linkText(s: Session): string {
	if (s.role === "driver" && s.driverId)
		return `Linked to driver ${s.driverId}`;
	if (s.role === "shipper" && s.shipperId)
		return `Linked to shipper ${s.shipperId}`;
	return NOT_LINKED;
}

function ProfileForm() {
	const auth = useAuth();
	const session = useSession();
	// Start from the session; a save reloads it and the fields follow.
	const [name, setName] = createSignal(() => session()?.displayName ?? "");
	const [org, setOrg] = createSignal(() => session()?.org ?? "");
	const [pending, setPending] = createSignal(false);
	const [error, setError] = createSignal<string | null>(null);

	const nameError = createMemo(() => {
		const n = name().trim();
		if (!n) return "Enter your name.";
		if (n.length > PROFILE_NAME_MAX)
			return `Use ${PROFILE_NAME_MAX} characters or fewer.`;
		return null;
	});
	const orgError = createMemo(() =>
		org().trim().length > PROFILE_ORG_MAX
			? `Use ${PROFILE_ORG_MAX} characters or fewer.`
			: null,
	);
	// Only what differs from the session, trimmed.
	const patch = createMemo<ProfilePatch>(() => {
		const out: ProfilePatch = {};
		if (name().trim() !== (session()?.displayName ?? ""))
			out.displayName = name().trim();
		if (org().trim() !== (session()?.org ?? "")) out.org = org().trim();
		return out;
	});
	const changed = () => Object.keys(patch()).length > 0;
	const canSave = () => !nameError() && !orgError() && changed() && !pending();

	const submit = async (e: SubmitEvent) => {
		e.preventDefault();
		if (!canSave()) return;
		const toSend = patch();
		setPending(true);
		setError(null);
		try {
			await auth.updateProfile(toSend);
			toast.success("Saved.");
		} catch (err) {
			setError(isAuthError(err) ? err.message : SAVE_FAILED);
		}
		setPending(false);
	};

	return (
		<form onSubmit={submit} class="flex max-w-md flex-col gap-4" novalidate>
			<FieldGroup>
				<Field data-invalid={nameError() ? "true" : undefined}>
					<FieldLabel for="account-name">Display name</FieldLabel>
					<Input
						id="account-name"
						class="h-11 text-sm"
						autocomplete="name"
						value={name()}
						onInput={(e) => setName(e.currentTarget.value)}
						aria-invalid={nameError() ? "true" : undefined}
						disabled={pending()}
					/>
					<FieldError>{nameError()}</FieldError>
				</Field>
				<Field data-invalid={orgError() ? "true" : undefined}>
					<FieldLabel for="account-org">Organisation</FieldLabel>
					<Input
						id="account-org"
						class="h-11 text-sm"
						autocomplete="organization"
						value={org()}
						onInput={(e) => setOrg(e.currentTarget.value)}
						aria-invalid={orgError() ? "true" : undefined}
						disabled={pending()}
					/>
					<FieldDescription>Farm or carrier name. Optional.</FieldDescription>
					<FieldError>{orgError()}</FieldError>
				</Field>
			</FieldGroup>
			<FormError message={error()} />
			<Button
				type="submit"
				class="h-11 self-start text-sm"
				disabled={!canSave()}
				aria-busy={pending() ? "true" : undefined}
			>
				<Show when={pending()}>
					<Spinner class="size-4" aria-hidden="true" role="presentation" />
				</Show>
				{pending() ? "Saving…" : "Save changes"}
			</Button>
		</form>
	);
}

function AccountDetails() {
	const session = useSession();
	return (
		<Show when={session()}>
			{(s) => (
				<section aria-labelledby="your-account" class="flex flex-col gap-3">
					<h2 id="your-account" class="text-base font-semibold">
						Your account
					</h2>
					<dl class="flex max-w-md flex-col gap-3 text-sm">
						<div class="flex flex-col gap-0.5">
							<dt class="text-muted-foreground">Email</dt>
							<dd class="break-all">{s().email || "—"}</dd>
						</div>
						<div class="flex flex-col gap-0.5">
							<dt class="text-muted-foreground">Role</dt>
							<dd>
								{s().role ? roleTitle(s().role!) : "—"}
								<p class="text-muted-foreground">
									Chosen when you joined. Ask us if it needs to change.
								</p>
							</dd>
						</div>
						<div class="flex flex-col gap-0.5">
							<dt class="text-muted-foreground">Account link</dt>
							<dd>{linkText(s())}</dd>
						</div>
					</dl>
				</section>
			)}
		</Show>
	);
}

export default function Account() {
	return (
		<AreaLayout label="Account">
			<Title>{pageTitle("Account")}</Title>
			<div class="flex flex-col gap-6">
				<PageHeader
					title="Account"
					description="How your name appears in Waypoint."
				/>
				<ProfileForm />
				<AccountDetails />
			</div>
		</AreaLayout>
	);
}
