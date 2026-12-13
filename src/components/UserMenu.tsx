import { useNavigate } from "@solidjs/router";
import { createSignal, Show } from "solid-js";
import { toast } from "solid-sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { isAuthError, useAuth, useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { initials, roleTitle } from "@/lib/view";
import { paths } from "@/router";

const SIGN_OUT_FAILED = "We couldn't sign you out. Please try again.";

/**
 * The account menu in the site header: avatar and name as the trigger, then a
 * read-only summary of who is signed in and "Sign out".
 *
 * To add an item: put another `DropdownMenuItem` in the second
 * `DropdownMenuGroup`, above "Sign out".
 */
export function UserMenu() {
	const session = useSession();
	const auth = useAuth();
	const navigate = useNavigate();
	const [signingOut, setSigningOut] = createSignal(false);

	// Sign out first, then leave: navigating first would hit the login page's
	// signed-in redirect. A rejection keeps the menu open (the menu's own
	// pending/error handling), so the item is usable again.
	const signOut = async () => {
		setSigningOut(true);
		try {
			await auth.signOut();
		} catch (e) {
			toast.error(isAuthError(e) ? e.message : SIGN_OUT_FAILED);
			throw e;
		} finally {
			setSigningOut(false);
		}
		navigate(paths.login(), { replace: true });
	};

	return (
		<Show when={session()}>
			{(s) => (
				<DropdownMenu>
					<DropdownMenuTrigger
						aria-label={`Account menu, ${s().displayName}`}
						class={cn(
							buttonVariants({ variant: "ghost" }),
							"min-h-11 min-w-11 gap-2 px-2",
						)}
					>
						<Avatar>
							<Show when={s().avatarUrl}>
								{(url) => (
									<AvatarImage
										src={url()}
										alt=""
										referrerpolicy="no-referrer"
									/>
								)}
							</Show>
							<AvatarFallback aria-hidden="true">
								{initials(s().displayName)}
							</AvatarFallback>
						</Avatar>
						<span class="hidden max-w-40 truncate sm:inline">
							{s().displayName}
						</span>
					</DropdownMenuTrigger>
					<DropdownMenuContent class="min-w-56" align="end">
						<DropdownMenuGroup>
							<DropdownMenuLabel class="flex flex-col gap-0.5 text-foreground">
								<span class="text-sm font-medium break-words">
									{s().displayName}
								</span>
								<Show when={s().email}>
									{(email) => (
										<span class="text-muted-foreground break-all">
											{email()}
										</span>
									)}
								</Show>
								<Show when={s().org}>
									{(org) => (
										<span class="text-muted-foreground break-words">
											{org()}
										</span>
									)}
								</Show>
								<Show when={s().role}>
									{(role) => (
										<span class="text-muted-foreground">
											{roleTitle(role())}
										</span>
									)}
								</Show>
							</DropdownMenuLabel>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuItem
								value="account"
								class="min-h-11 text-sm"
								onSelect={() => navigate(paths.account())}
							>
								Account
							</DropdownMenuItem>
							<DropdownMenuItem
								value="sign-out"
								class="min-h-11 text-sm"
								disabled={signingOut()}
								onSelect={signOut}
							>
								<Show when={signingOut()}>
									<Spinner aria-hidden="true" role="presentation" />
								</Show>
								{signingOut() ? "Signing out…" : "Sign out"}
							</DropdownMenuItem>
						</DropdownMenuGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			)}
		</Show>
	);
}
