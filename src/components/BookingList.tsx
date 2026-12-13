import { For, Match, Show, Switch } from "solid-js";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Booking, BookingStatus } from "@/lib/domain";
import { formatDateTimeJst, formatYen } from "@/lib/format";
import {
	bookingRouteLabel,
	bookingStatusBadgeVariant,
	bookingStatusLabel,
	palletsLabel,
} from "@/lib/view";
import { cn } from "@/lib/utils";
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

function Times(props: { label: string; iso: string }) {
	return (
		<div class="flex flex-col">
			<dt class="text-sm text-muted-foreground">{props.label}</dt>
			<dd class="text-base font-medium">
				<time datetime={props.iso}>{formatDateTimeJst(props.iso)}</time>
			</dd>
		</div>
	);
}

const ICON =
	"size-4 shrink-0 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2]";

/** A shape per status, so the badge is told apart by more than its colour. */
function StatusIcon(props: { status: BookingStatus }) {
	return (
		<Switch>
			<Match when={props.status === "open"}>
				<svg viewBox="0 0 24 24" class={ICON} aria-hidden="true">
					<circle cx="12" cy="12" r="10" />
					<polyline points="12 6 12 12 16 14" />
				</svg>
			</Match>
			<Match when={props.status === "matched"}>
				<svg viewBox="0 0 24 24" class={ICON} aria-hidden="true">
					<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
					<path d="M15 18H9" />
					<path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
					<circle cx="17" cy="18" r="2" />
					<circle cx="7" cy="18" r="2" />
				</svg>
			</Match>
			<Match when={props.status === "confirmed"}>
				<svg viewBox="0 0 24 24" class={ICON} aria-hidden="true">
					<circle cx="12" cy="12" r="10" />
					<path d="m9 12 2 2 4-4" />
				</svg>
			</Match>
		</Switch>
	);
}

const BADGE = "h-7 gap-1.5 px-2.5 text-sm";

/**
 * One card per booking: stacked on a phone, then two columns from lg and three
 * from xl so the cards fill the page width. Order of importance within a card:
 * what it is (cargo), where it stands (status), where and when, then the price.
 * The caller supplies the order.
 */
export function BookingList(props: { bookings: Booking[] }) {
	return (
		<>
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
							<li class="flex flex-col gap-3 border p-4">
								<div class="flex flex-col gap-2">
									<h2 class="text-lg leading-snug font-semibold">{b.cargo}</h2>
									<Badge
										variant={bookingStatusBadgeVariant(b.status)}
										class={cn(BADGE, "self-start")}
									>
										<StatusIcon status={b.status} />
										{bookingStatusLabel(b.status)}
									</Badge>
								</div>
								<p class="text-base">{bookingRouteLabel(b)}</p>
								<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
									<Times label="Ready from" iso={b.readyAt} />
									<Times label="Deliver by" iso={b.deliverBy} />
								</dl>
								<div class="flex flex-wrap items-center gap-2 border-t pt-3">
									<span class="text-base">{palletsLabel(b.pallets)}</span>
									<Show when={b.chilled}>
										<Badge variant="secondary" class={BADGE}>
											Chilled
										</Badge>
									</Show>
									<Show when={b.priority}>
										<Badge variant="secondary" class={BADGE}>
											Medical priority
										</Badge>
									</Show>
									<span class="ml-auto text-lg font-semibold">
										{formatYen(b.priceYen)}
									</span>
								</div>
								<p class="text-sm text-muted-foreground">{b.id}</p>
							</li>
						)}
					</For>
				</ul>
			</Show>
		</>
	);
}
