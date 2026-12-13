import { For, Show } from "solid-js";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Booking } from "@/lib/domain";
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
			class={cn(buttonVariants({ size: "lg" }), props.class)}
		>
			Book a load
		</a>
	);
}

function Times(props: { label: string; iso: string }) {
	return (
		<div class="flex gap-1">
			<dt class="text-muted-foreground">{props.label}</dt>
			<dd>
				<time datetime={props.iso}>{formatDateTimeJst(props.iso)}</time>
			</dd>
		</div>
	);
}

/** One row per booking, stacked so it reads on a phone. The caller supplies the order. */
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
				<ul class="flex flex-col gap-3">
					<For each={props.bookings}>
						{(b) => (
							<li class="flex flex-col gap-2 border p-4 text-sm">
								<div class="flex flex-wrap items-start justify-between gap-2">
									<h2 class="text-base font-semibold">{b.cargo}</h2>
									<Badge variant={bookingStatusBadgeVariant(b.status)}>
										{bookingStatusLabel(b.status)}
									</Badge>
								</div>
								<p class="text-xs text-muted-foreground">{b.id}</p>
								<p>{bookingRouteLabel(b)}</p>
								<dl class="flex flex-col gap-1">
									<Times label="Ready from" iso={b.readyAt} />
									<Times label="Deliver by" iso={b.deliverBy} />
								</dl>
								<div class="flex flex-wrap items-center gap-2">
									<span>{palletsLabel(b.pallets)}</span>
									<Show when={b.chilled}>
										<Badge variant="secondary">Chilled</Badge>
									</Show>
									<Show when={b.priority}>
										<Badge variant="secondary">Medical priority</Badge>
									</Show>
									<span class="ml-auto font-semibold">
										{formatYen(b.priceYen)}
									</span>
								</div>
							</li>
						)}
					</For>
				</ul>
			</Show>
		</>
	);
}
