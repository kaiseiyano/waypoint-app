import type { JSX } from "@solidjs/web";
import { For, Loading, Show } from "solid-js";
import { RequireRole } from "@/components/RequireRole";
import { LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { UserMenu } from "@/components/UserMenu";
import { readApiUrl } from "@/lib/api";
import { APP_NAME } from "@/lib/constants";
import type { Role } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { paths } from "@/router";

/** True when no API URL is set, so the pages show the mock API's demo data. */
const SIMULATED = readApiUrl() === null;

export interface NavItem {
	label: string;
	href: string;
}

/** The shared site layout: a full-width header, then the page for one role. */
export function AreaLayout(props: {
	/** Omit to allow any signed-in user with a role. */
	role?: Role;
	label: string;
	nav?: NavItem[];
	children: JSX.Element;
}) {
	return (
		<div class="min-h-dvh">
			<header class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2">
				<a href={paths()} class="text-sm font-medium">
					{APP_NAME}
				</a>
				<span class="text-muted-foreground">{props.label}</span>
				<Show when={props.nav}>
					{(nav) => (
						<nav aria-label={props.label} class="flex flex-wrap gap-1">
							<For each={nav()}>
								{(item) => (
									// The router marks the current link with aria-current="page" itself.
									<a
										href={item.href}
										class={cn(
											buttonVariants({ variant: "ghost" }),
											"h-11 px-3 text-sm aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:underline aria-[current=page]:underline-offset-4",
										)}
									>
										{item.label}
									</a>
								)}
							</For>
						</nav>
					)}
				</Show>
				<div class="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
					<Show when={SIMULATED}>
						<Badge variant="secondary">Simulated data</Badge>
					</Show>
					<Loading fallback={<span class="text-muted-foreground">…</span>}>
						<UserMenu />
					</Loading>
				</div>
			</header>
			<main class="mx-auto w-full max-w-7xl px-4 py-6">
				<Loading fallback={<LoadingState />}>
					<RequireRole role={props.role}>{props.children}</RequireRole>
				</Loading>
			</main>
		</div>
	);
}
