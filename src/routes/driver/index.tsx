import { Title } from "@solidjs/meta";
import { Errored, Loading, Show } from "solid-js";
import { MapLegend } from "@/components/MapLegend";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { StopList } from "@/components/StopList";
import { TripActions } from "@/components/TripActions";
import { TripMap } from "@/components/TripMap";
import { TripUpdateList } from "@/components/TripUpdateList";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import {
	useCurrentTrip,
	useStartTrip,
	useStops,
	useTripUpdates,
} from "@/lib/data";
import type { Trip } from "@/lib/domain";
import { formatPercent, formatTimeJst } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
	loadRatio,
	routeLabel,
	tripStatusBadgeVariant,
	tripStatusLabel,
	truckTypeLabel,
} from "@/lib/view";

// Desktop grid slots. Two columns (map 2fr, schedule 1fr); the map spans every row on the left.
// On phones none of these apply: the DOM order (actions, summary, map, stops, updates) is the stack.
// Trip actions come first in both, so "Start trip" is the first thing the driver sees.
const SLOT_MAP =
	"lg:sticky lg:top-4 lg:col-start-1 lg:row-span-4 lg:row-start-1";
const SLOT_ACTIONS = "lg:col-start-2 lg:row-start-1";
const SLOT_SUMMARY = "lg:col-start-2 lg:row-start-2";
const SLOT_STOPS = "lg:col-start-2 lg:row-start-3";
const SLOT_UPDATES = "lg:col-start-2 lg:row-start-4";

/**
 * The map is a square on phones (full width, at most 75% of the screen height) and, from lg, as
 * large as fits under the site header and page title without scrolling the page. Past that cap it
 * is wider than tall. 19rem covers the site header, page title, "Route" heading, legend and padding.
 */
const MAP_SIZE =
	"aspect-square min-h-72 max-h-[75dvh] lg:max-h-[max(18rem,calc(100dvh-19rem))]";

function TripStops(props: { tripId: string }) {
	const stops = useStops(() => props.tripId);
	return (
		<>
			<section
				aria-labelledby="route-map"
				class={cn("flex flex-col gap-2", SLOT_MAP)}
			>
				<h2 id="route-map" class="text-base font-medium">
					Route
				</h2>
				<TripMap stops={stops()} class={MAP_SIZE} />
				<MapLegend stops={stops()} />
			</section>
			<section
				aria-labelledby="todays-stops"
				class={cn("flex flex-col gap-2", SLOT_STOPS)}
			>
				<h2 id="todays-stops" class="text-base font-medium">
					Today's stops
				</h2>
				<StopList stops={stops()} />
			</section>
		</>
	);
}

function TripUpdatesBody(props: { tripId: string }) {
	const updates = useTripUpdates(() => props.tripId);
	return <TripUpdateList updates={updates()} />;
}

function TripUpdates(props: { tripId: string }) {
	return (
		<section
			aria-labelledby="trip-updates"
			class={cn("flex flex-col gap-2", SLOT_UPDATES)}
		>
			<h2 id="trip-updates" class="text-base font-medium">
				Trip updates
			</h2>
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<TripUpdatesBody tripId={props.tripId} />
				</Loading>
			</Errored>
		</section>
	);
}

function TripSummary(props: { trip: Trip }) {
	return (
		<section
			aria-label={`Trip ${props.trip.id}`}
			class={cn("flex flex-col gap-2 border p-3", SLOT_SUMMARY)}
		>
			<div class="flex min-w-0 flex-col">
				<span class="font-medium">{props.trip.id}</span>
				<span class="text-muted-foreground">{routeLabel(props.trip)}</span>
			</div>
			<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
				<Badge variant={tripStatusBadgeVariant(props.trip.status)}>
					{tripStatusLabel(props.trip.status)}
				</Badge>
				<Badge variant="secondary">
					{truckTypeLabel(props.trip.truckType)}
				</Badge>
				<span>Departs {formatTimeJst(props.trip.departsAt)}</span>
				<span>
					Load now{" "}
					{formatPercent(
						loadRatio(props.trip.loadPallets, props.trip.capacityPallets),
					)}
				</span>
			</div>
		</section>
	);
}

function DriverTrip(props: { driverId: string }) {
	const trip = useCurrentTrip(() => props.driverId);
	const start = useStartTrip(trip);
	return (
		<Show
			when={trip()}
			fallback={<EmptyState title="No trip assigned today." />}
		>
			{(t) => (
				<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:items-start">
					<TripActions trip={t()} onStart={start} class={SLOT_ACTIONS} />
					<TripSummary trip={t()} />
					<Errored
						fallback={(err, reset) => (
							<div class={SLOT_STOPS}>
								<ErrorState error={err()} reset={reset} />
							</div>
						)}
					>
						<Loading
							fallback={
								<div class={SLOT_STOPS}>
									<LoadingState />
								</div>
							}
						>
							<TripStops tripId={t().id} />
						</Loading>
					</Errored>
					<TripUpdates tripId={t().id} />
				</div>
			)}
		</Show>
	);
}

export default function DriverHome() {
	const session = useSession();
	return (
		<div class="mx-auto flex max-w-7xl flex-col gap-6">
			<Title>{pageTitle("Today's trip")}</Title>
			<PageHeader title="Today's trip" description="Your trip and stops." />
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<Show
						when={session()?.driverId}
						fallback={
							<EmptyState title="Your account isn't linked to a driver." />
						}
					>
						{(id) => <DriverTrip driverId={id()} />}
					</Show>
				</Loading>
			</Errored>
		</div>
	);
}
