import type { JSX } from "@solidjs/web";
import { Loading, Show } from "solid-js";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/lib/auth";
import { APP_NAME } from "@/lib/constants";
import { homePathFor } from "@/lib/landing";
import { cn } from "@/lib/utils";
import { paths } from "@/router";

const navLink = cn(
	buttonVariants({ variant: "ghost" }),
	"h-11 px-3 text-sm aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:underline aria-[current=page]:underline-offset-4",
);

function SessionLink() {
	const session = useSession();
	return (
		<Show
			when={session()}
			fallback={
				<a href={paths.login()} class={navLink}>
					Sign in
				</a>
			}
		>
			{(s) => (
				<a href={homePathFor(s())} class={navLink}>
					Open app
				</a>
			)}
		</Show>
	);
}

/** Layout for public pages: header and footer, no sign-in or role required. */
export function SiteLayout(props: { children: JSX.Element }) {
	return (
		<div class="flex min-h-dvh flex-col">
			<header class="border-b">
				{/* Same max-w-7xl/px-4 box as <main>, so the header lines up with the page below it. */}
				<div class="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4">
					<a
						href={paths()}
						class="inline-flex min-h-11 items-center text-xl font-semibold tracking-tight"
					>
						{APP_NAME}
					</a>
					<nav aria-label="Site" class="flex flex-wrap gap-1">
						<a href={paths.pricing()} class={navLink}>
							Pricing
						</a>
					</nav>
					<div class="ml-auto flex items-center justify-end">
						<Loading fallback={<span class="text-muted-foreground">…</span>}>
							<SessionLink />
						</Loading>
					</div>
				</div>
			</header>
			<main class="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
				{props.children}
			</main>
			<footer class="border-t">
				<div class="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 text-sm">
					<span class="font-medium">{APP_NAME}</span>
					<a href={paths.pricing()} class={navLink}>
						Pricing
					</a>
				</div>
			</footer>
		</div>
	);
}
