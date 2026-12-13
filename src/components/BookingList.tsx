import { For, Match, Show, Switch } from "solid-js";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { BookingStatus, BookingSummary } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { bookingStatusBadgeVariant, bookingStatusLabel } from "@/lib/view";
import { paths } from "@/router";

/** The "Book a load" link, styled as a button. */
export function BookLink(props: { class?: string }) {
	return (
		<a
			href={paths.shipper.new()}
			class={cn(buttonVariants({ size: "lg" }), "h-12 text-base", props.class)}
		>
			Book a load
		</a>
	);
}

const ICON =
	"size-4 shrink-0 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2]";

/** A shape per status, so the badge is told apart by more than its colour. */
export function BookingStatusIcon(props: { status: BookingStatus }) {
	return (
		<Switch>
			<Match when={props.status === "pending"}>
				<svg viewBox="0 0 24 24" class={ICON} aria-hidden="true">
					<circle cx="12" cy="12" r="10" />
					<polyline points="12 6 12 12 16 14" />
				</svg>
			</Match>
			<Match when={props.status === "scheduled"}>
				<svg viewBox="0 0 24 24" class={ICON} aria-hidden="true">
					<circle cx="12" cy="12" r="10" />
					<path d="m9 12 2 2 4-4" />
				</svg>
			</Match>
			<Match when={props.status === "unassigned"}>
				<svg viewBox="0 0 24 24" class={ICON} aria-hidden="true">
					<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
					<path d="M12 9v4" />
					<path d="M12 17h.01" />
				</svg>
			</Match>
		</Switch>
	);
}

export const STATUS_BADGE = "h-7 gap-1.5 px-2.5 text-sm";

/** A status badge with its icon. */
export function BookingStatusBadge(props: {
	status: BookingStatus;
	class?: string;
}) {
	return (
		<Badge
			variant={bookingStatusBadgeVariant(props.status)}
			class={cn(STATUS_BADGE, props.class)}
		>
			<BookingStatusIcon status={props.status} />
			{bookingStatusLabel(props.status)}
		</Badge>
	);
}

/**
 * One card per booking, newest first as the API orders them: stacked on a phone, then
 * two columns from lg and three from xl so the cards fill the page width. Each card
 * shows what it is, where it stands and its reference, and opens the booking's details.
 */
export function BookingList(props: { bookings: BookingSummary[] }) {
	return (
		<Show
			when={props.bookings.length > 0}
			// The page puts "Book a load" above the list, so the empty state has no link of its own.
			fallback={
				<EmptyState
					title="No bookings yet."
					description="Book a load and it will show up here."
				/>
			}
		>
			<ul class="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
				<For each={props.bookings}>
					{(b) => (
						<li>
							<a
								href={paths.shipper.bookings(b.id)}
								class="flex flex-col gap-2 border p-4 hover:bg-muted/50 focus-visible:bg-muted/50"
							>
								<h2 class="text-lg leading-snug font-semibold">{b.cargo}</h2>
								<div class="flex flex-wrap items-center gap-3">
									<BookingStatusBadge status={b.status} />
									<span class="text-sm text-muted-foreground">{b.id}</span>
									<span class="ml-auto text-sm font-medium underline underline-offset-4">
										Details
									</span>
								</div>
							</a>
						</li>
					)}
				</For>
			</ul>
		</Show>
	);
}
