import type { JSX } from "@solidjs/web";
import { Match, Show, Switch } from "solid-js";
import { BookingStatusBadge } from "@/components/BookingList";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { locationName } from "@/lib/booking";
import type { Booking, Warehouse } from "@/lib/domain";
import { formatDateTimeJst } from "@/lib/format";
import {
	deliveryMethodBadgeVariant,
	deliveryMethodDescription,
	deliveryMethodLabel,
	dimensionsLabel,
	palletsLabel,
} from "@/lib/view";

function Row(props: { label: string; children: JSX.Element }) {
	return (
		<div class="flex flex-col">
			<dt class="text-sm text-muted-foreground">{props.label}</dt>
			<dd class="text-base font-medium">{props.children}</dd>
		</div>
	);
}

type Scheduled = Extract<Booking, { status: "scheduled" }>;
type Unassigned = Extract<Booking, { status: "unassigned" }>;

function When(props: { iso: string }) {
	return <time datetime={props.iso}>{formatDateTimeJst(props.iso)}</time>;
}

/**
 * One booking: where planning stands (still planning, the scheduled times, or why no truck
 * was found), then the load as it was booked. Warehouse ends are named from `warehouses`.
 */
export function BookingDetail(props: {
	booking: Booking;
	warehouses: Warehouse[];
}) {
	const load = () => props.booking.load;
	const scheduled = (): Scheduled | undefined =>
		props.booking.status === "scheduled" ? props.booking : undefined;
	const unassigned = (): Unassigned | undefined =>
		props.booking.status === "unassigned" ? props.booking : undefined;
	return (
		<div class="flex flex-col gap-6">
			<section
				aria-labelledby="booking-status"
				class="flex flex-col gap-3 border p-4"
			>
				<div class="flex flex-wrap items-center gap-3">
					<h2 id="booking-status" class="text-lg font-semibold">
						Status
					</h2>
					<BookingStatusBadge status={props.booking.status} />
				</div>
				<Switch>
					<Match when={scheduled()}>
						{(b) => (
							<>
								<div class="flex flex-col gap-1">
									<Badge
										variant={deliveryMethodBadgeVariant(b().assignment.method)}
										class="self-start"
									>
										{deliveryMethodLabel(b().assignment.method)}
									</Badge>
									<p class="text-muted-foreground">
										{deliveryMethodDescription(b().assignment.method)}
									</p>
								</div>
								<dl class="grid gap-x-6 gap-y-2 sm:grid-cols-2">
									<Row label="Planned pick-up">
										<When iso={b().assignment.pickupAt} />
									</Row>
									<Row label="Planned delivery">
										<When iso={b().assignment.dropoffAt} />
									</Row>
								</dl>
							</>
						)}
					</Match>
					<Match when={unassigned()}>
						{(b) => (
							<>
								<p class="text-base">{b().reason}</p>
								<p class="text-muted-foreground">
									Waypoint tries again whenever trucks, shifts or warehouse
									space change.
								</p>
							</>
						)}
					</Match>
					<Match when={props.booking.status === "pending"}>
						<p role="status" class="flex items-center gap-2 text-base">
							<Spinner
								class="size-4 motion-reduce:animate-none"
								aria-hidden="true"
								role="presentation"
							/>
							Planning. This page updates by itself.
						</p>
					</Match>
				</Switch>
			</section>

			<section aria-labelledby="booking-load" class="flex flex-col gap-3">
				<h2 id="booking-load" class="text-lg font-semibold">
					The load
				</h2>
				<dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
					<Row label="Pick up from">
						{locationName(load().pickup, props.warehouses)}
					</Row>
					<Row label="Deliver to">
						{locationName(load().dropoff, props.warehouses)}
					</Row>
					<Row label="Ready from">
						<When iso={load().readyAt} />
					</Row>
					<Row label="Deliver by">
						<When iso={load().deliverBy} />
					</Row>
					<Row label="Pallets">{palletsLabel(load().pallets)}</Row>
					<Row label="Size">{dimensionsLabel(load().dimensionsCm)}</Row>
					<Row label="Chilled truck">
						<Show when={load().chilled} fallback="Not needed">
							Needed
						</Show>
					</Row>
				</dl>
			</section>
		</div>
	);
}
