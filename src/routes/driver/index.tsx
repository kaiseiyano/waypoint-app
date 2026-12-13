import { Title } from "@solidjs/meta";
import { Errored, Loading, Show } from "solid-js";
import { MapLegend } from "@/components/MapLegend";
import { PageHeader } from "@/components/PageHeader";
import { Placeholder } from "@/components/Placeholder";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { StopList } from "@/components/StopList";
import { TripMap } from "@/components/TripMap";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import { useCurrentTrip, useStops } from "@/lib/data";
import type { Trip } from "@/lib/domain";
import { formatPercent, formatTimeJst } from "@/lib/format";
import { loadRatio, routeLabel, truckTypeLabel } from "@/lib/view";

function TripStops(props: { tripId: string }) {
	const stops = useStops(() => props.tripId);
	return (
		<>
			<section aria-labelledby="route-map" class="flex flex-col gap-2">
				<h2 id="route-map" class="text-base font-medium">
					Route
				</h2>
				<TripMap stops={stops()} />
				<MapLegend stops={stops()} />
			</section>
			<section aria-labelledby="todays-stops" class="flex flex-col gap-2">
				<h2 id="todays-stops" class="text-base font-medium">
					Today's stops
				</h2>
				<StopList stops={stops()} />
			</section>
		</>
	);
}

function TripSummary(props: { trip: Trip }) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>{props.trip.id}</CardTitle>
				<CardDescription>{routeLabel(props.trip)}</CardDescription>
			</CardHeader>
			<CardContent class="flex flex-wrap gap-x-6 gap-y-2">
				<span>Departs {formatTimeJst(props.trip.departsAt)}</span>
				<Badge variant="secondary">
					{truckTypeLabel(props.trip.truckType)}
				</Badge>
				<span>
					Load now{" "}
					{formatPercent(
						loadRatio(props.trip.loadPallets, props.trip.capacityPallets),
					)}
				</span>
			</CardContent>
		</Card>
	);
}

function DriverTrip(props: { driverId: string }) {
	const trip = useCurrentTrip(() => props.driverId);
	return (
		<Show
			when={trip()}
			fallback={<EmptyState title="No trip assigned today." />}
		>
			{(t) => (
				<>
					<TripSummary trip={t()} />
					<Placeholder
						title="Updates from dispatch"
						description="New pickups that dispatch adds to your trip appear here."
					/>
					<Errored
						fallback={(err, reset) => (
							<ErrorState error={err()} reset={reset} />
						)}
					>
						<Loading fallback={<LoadingState />}>
							<TripStops tripId={t().id} />
						</Loading>
					</Errored>
					<Placeholder
						title="Trip actions"
						description="Start trip and Call dispatch."
						class="min-h-11"
					/>
				</>
			)}
		</Show>
	);
}

export default function DriverHome() {
	const session = useSession();
	return (
		<div class="mx-auto flex max-w-3xl flex-col gap-6">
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
