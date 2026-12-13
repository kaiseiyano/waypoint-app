import type { JSX } from "@solidjs/web";
import { For, Loading, Show } from "solid-js";
import { RequireRole } from "@/components/RequireRole";
import { LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/lib/auth";
import { APP_NAME } from "@/lib/constants";
import type { Role } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { paths } from "@/router";

export interface NavItem {
	label: string;
	href: string;
}

function SessionLabel() {
	const session = useSession();
	return (
		<span class="text-muted-foreground">
			{session()?.displayName} ({session()?.org})
		</span>
	);
}

/** The shared site layout: a full-width header, then the page for one role. */
export function AreaLayout(props: {
	role: Role;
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
											"aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:underline aria-[current=page]:underline-offset-4",
										)}
									>
										{item.label}
									</a>
								)}
							</For>
						</nav>
					)}
				</Show>
				<div class="ml-auto flex items-center gap-3">
					<Badge variant="secondary">Simulated data</Badge>
					<Loading fallback={<span class="text-muted-foreground">…</span>}>
						<SessionLabel />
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
