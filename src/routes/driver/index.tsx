import { Title } from "@solidjs/meta";
import {
	createEffect,
	createMemo,
	createSignal,
	Errored,
	For,
	Loading,
	Show,
} from "solid-js";
import { toast } from "solid-sonner";
import { MapLegend } from "@/components/MapLegend";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { StopList } from "@/components/StopList";
import { TripMap } from "@/components/TripMap";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { pageTitle } from "@/lib/constants";
import { useDriver, useSchedule } from "@/lib/data";
import type { Driver, TripId } from "@/lib/domain";
import {
	formatDistanceKm,
	formatDuration,
	formatPercent,
	formatTimeJst,
} from "@/lib/format";
import { selectTrip, toTripView, type TripView } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import {
	deliveryMethodBadgeVariant,
	deliveryMethodLabel,
	loadRatio,
	palletsLabel,
	routeLabel,
	truckTypeLabel,
} from "@/lib/view";
import { paths } from "@/router";

// Desktop grid slots. Two columns (map 2fr, schedule 1fr); the map spans both rows on the left.
// On phones none of these apply: the DOM order (summary, map, stops) is the stack.
const SLOT_MAP =
	"lg:sticky lg:top-4 lg:col-start-1 lg:row-span-2 lg:row-start-1";
const SLOT_SUMMARY = "lg:col-start-2 lg:row-start-1";
const SLOT_STOPS = "lg:col-start-2 lg:row-start-2";

/**
 * The map is a square on phones (full width, at most 75% of the screen height) and, from lg, as
 * large as fits under the site header and page title without scrolling the page. Past that cap it
 * is wider than tall. 19rem covers the site header, page title, "Route" heading, legend and padding.
 */
const MAP_SIZE =
	"aspect-square min-h-72 max-h-[75dvh] lg:max-h-[max(18rem,calc(100dvh-19rem))]";

/** One button per trip, in departure order; the chosen trip shows below. */
function TripPicker(props: {
	trips: TripView[];
	selectedId: TripId;
	onChoose: (id: TripId) => void;
}) {
	return (
		<nav aria-label="Trips" class="flex flex-wrap gap-2">
			<For each={props.trips}>
				{(trip) => (
					<button
						type="button"
						aria-pressed={trip.id === props.selectedId ? "true" : "false"}
						class={cn(
							buttonVariants({ variant: "outline" }),
							"h-11 px-3 text-sm aria-[pressed=true]:bg-muted aria-[pressed=true]:font-semibold",
						)}
						onClick={() => props.onChoose(trip.id)}
					>
						{trip.id} · {formatTimeJst(trip.departsAt)}
					</button>
				)}
			</For>
		</nav>
	);
}

function TripSummary(props: { trip: TripView; driver: Driver | null }) {
	return (
		<section
			aria-label={`Trip ${props.trip.id}`}
			class="flex flex-col gap-2 border p-3"
		>
			<div class="flex min-w-0 flex-col">
				<span class="font-medium">{props.trip.id}</span>
				<span class="text-muted-foreground">{routeLabel(props.trip)}</span>
			</div>
			<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
				<Badge variant={deliveryMethodBadgeVariant(props.trip.method)}>
					{deliveryMethodLabel(props.trip.method)}
				</Badge>
				<Show when={props.driver}>
					{(d) => (
						<Badge variant="secondary">{truckTypeLabel(d().truckType)}</Badge>
					)}
				</Show>
				<span>
					Departs{" "}
					<time datetime={props.trip.departsAt}>
						{formatTimeJst(props.trip.departsAt)}
					</time>
				</span>
				<span>
					Arrives{" "}
					<time datetime={props.trip.arrivesAt}>
						{formatTimeJst(props.trip.arrivesAt)}
					</time>
				</span>
			</div>
			<div class="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
				<span>
					{formatDistanceKm(props.trip.distanceMeters)} ·{" "}
					{formatDuration(props.trip.travelSeconds)} driving
				</span>
				<span>
					Most on board {palletsLabel(props.trip.peakPallets)}
					<Show when={props.driver}>
						{(d) => (
							<>
								{" "}
								of {d().capacityPallets} (
								{formatPercent(
									loadRatio(props.trip.peakPallets, d().capacityPallets),
								)}
								)
							</>
						)}
					</Show>
				</span>
			</div>
		</section>
	);
}

function TripDetails(props: {
	trip: TripView;
	trips: TripView[];
	driver: Driver | null;
	onChoose: (id: TripId) => void;
}) {
	return (
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start">
			<div class={cn("flex flex-col gap-3", SLOT_SUMMARY)}>
				<Show when={props.trips.length > 1}>
					<TripPicker
						trips={props.trips}
						selectedId={props.trip.id}
						onChoose={props.onChoose}
					/>
				</Show>
				<TripSummary trip={props.trip} driver={props.driver} />
			</div>
			<section
				aria-labelledby="route-map"
				class={cn("flex flex-col gap-2", SLOT_MAP)}
			>
				<h2 id="route-map" class="text-base font-medium">
					Route
				</h2>
				<TripMap stops={props.trip.stops} class={MAP_SIZE} />
				<MapLegend stops={props.trip.stops} />
			</section>
			<section
				aria-labelledby="trip-stops"
				class={cn("flex flex-col gap-2", SLOT_STOPS)}
			>
				<h2 id="trip-stops" class="text-base font-medium">
					Stops
				</h2>
				<StopList stops={props.trip.stops} />
			</section>
		</div>
	);
}

/** Shown until the driver has saved a truck and shifts: without them nothing can be planned. */
function SetupPrompt() {
	return (
		<section
			aria-labelledby="setup-truck"
			class="flex flex-col items-start gap-3 border p-4"
		>
			<h2 id="setup-truck" class="text-base font-medium">
				Set up your truck and shifts
			</h2>
			<p class="text-muted-foreground">
				Waypoint plans trips only for the shifts you add.
			</p>
			<a
				href={paths.driver.profile()}
				class={cn(buttonVariants({ size: "lg" }), "h-12 text-base")}
			>
				Add your truck and shifts
			</a>
		</section>
	);
}

function Schedule() {
	const driver = useDriver();
	const schedule = useSchedule();
	const trips = createMemo(() => schedule().trips.map(toTripView));
	const [chosen, setChosen] = createSignal<TripId | null>(null);
	const trip = createMemo(() => selectTrip(trips(), chosen()));

	// A new revision while the page is open: the plan was replaced, so say so once.
	createEffect(
		() => schedule().revision,
		(revision, previous) => {
			if (previous !== undefined && revision !== previous)
				toast.info("Your schedule changed.");
		},
	);

	return (
		<div class="flex flex-col gap-6">
			<Show when={driver() === null}>
				<SetupPrompt />
			</Show>
			<Show
				when={trip()}
				fallback={
					<EmptyState
						title="No trips planned yet."
						description="New trips show up here as soon as they're planned."
					/>
				}
			>
				{(t) => (
					<TripDetails
						trip={t()}
						trips={trips()}
						driver={driver()}
						onChoose={setChosen}
					/>
				)}
			</Show>
		</div>
	);
}

export default function DriverHome() {
	return (
		<div class="mx-auto flex max-w-7xl flex-col gap-6">
			<Title>{pageTitle("Your schedule")}</Title>
			<PageHeader
				title="Your schedule"
				description="Your trips, their stops, and what to load or unload at each."
			/>
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<Schedule />
				</Loading>
			</Errored>
		</div>
	);
}
