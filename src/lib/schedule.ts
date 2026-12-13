// Pure view model for the driver's schedule: turns the API's ScheduledTrip into what the
// map, the stop list and the trip summary show. No clock, no DOM.
import type {
	BookingId,
	DeliveryMethod,
	Leg,
	Place,
	ScheduledTrip,
	StopActionType,
	StopId,
	Timestamp,
	TripId,
} from "./domain";
import { palletsLabel } from "./view";

/** Start and end are the trip's first and last stops; a middle stop is named by what happens there. */
export type StopKind = "start" | "pickup" | "handover" | "dropoff" | "end";

export interface StopActionView {
	type: StopActionType;
	bookingId: BookingId;
	cargo: string;
	pallets: number;
	/** "Load Peaches (1 pallet)". */
	text: string;
}

export interface StopView {
	id: StopId;
	/** 1-based position in driving order. */
	sequence: number;
	place: Place;
	kind: StopKind;
	arrivesAt: Timestamp;
	departsAt: Timestamp;
	actions: StopActionView[];
	/** Every action's text, joined: "Load Auto parts (2 pallets) · Unload Peaches (1 pallet)". */
	summary: string;
	/** Travel from the previous stop; absent on the first. */
	incomingLeg?: Leg;
	/** Pallets on the truck when it leaves this stop. */
	palletsOnBoard: number;
}

export interface TripView {
	id: TripId;
	method: DeliveryMethod;
	stops: StopView[];
	origin: Place;
	destination: Place;
	/** When the truck leaves the first stop. */
	departsAt: Timestamp;
	/** When the truck reaches the last stop. */
	arrivesAt: Timestamp;
	distanceMeters: number;
	travelSeconds: number;
	/** Most pallets on board at once. */
	peakPallets: number;
	bookingCount: number;
}

const VERB: Record<StopActionType, string> = { load: "Load", unload: "Unload" };

/** True for a stop between the first and the last: where a waypoint trip loads or unloads on the way. */
export function isWaypointStop(kind: StopKind): boolean {
	return kind !== "start" && kind !== "end";
}

function kindFor(
	index: number,
	count: number,
	types: StopActionType[],
): StopKind {
	if (index === 0) return "start";
	if (index === count - 1) return "end";
	if (types.every((t) => t === "load")) return "pickup";
	if (types.every((t) => t === "unload")) return "dropoff";
	return "handover";
}

/** Pallets as a short decimal, so 0.1 + 0.2 shows as 0.3. */
const tidy = (n: number) => Math.round(n * 1000) / 1000;

export function toTripView(trip: ScheduledTrip): TripView {
	let onBoard = 0;
	let peak = 0;
	let distance = 0;
	let travel = 0;
	const stops = trip.stops.map((stop, index): StopView => {
		const actions = stop.actions.map((a): StopActionView => {
			const load = trip.loads[a.bookingId];
			const cargo = load?.cargo ?? a.bookingId;
			const pallets = load?.pallets ?? 0;
			onBoard = tidy(onBoard + (a.type === "load" ? pallets : -pallets));
			peak = Math.max(peak, onBoard);
			return {
				type: a.type,
				bookingId: a.bookingId,
				cargo,
				pallets,
				text: `${VERB[a.type]} ${cargo} (${palletsLabel(pallets)})`,
			};
		});
		if (stop.incomingLeg) {
			distance += stop.incomingLeg.distanceMeters;
			travel += stop.incomingLeg.travelSeconds;
		}
		const view: StopView = {
			id: stop.id,
			sequence: index + 1,
			place: stop.place,
			kind: kindFor(
				index,
				trip.stops.length,
				stop.actions.map((a) => a.type),
			),
			arrivesAt: stop.arrivesAt,
			departsAt: stop.departsAt,
			actions,
			summary: actions.map((a) => a.text).join(" · "),
			palletsOnBoard: onBoard,
		};
		if (stop.incomingLeg) view.incomingLeg = { ...stop.incomingLeg };
		return view;
	});
	const first = trip.stops[0];
	const last = trip.stops[trip.stops.length - 1];
	return {
		id: trip.id,
		method: trip.method,
		stops,
		origin: first.place,
		destination: last.place,
		departsAt: first.departsAt,
		arrivesAt: last.arrivesAt,
		distanceMeters: distance,
		travelSeconds: travel,
		peakPallets: peak,
		bookingCount: Object.keys(trip.loads).length,
	};
}

/** The trip with this id, or the first trip when it is gone (or none was chosen). Null for no trips. */
export function selectTrip<T extends { id: TripId }>(
	trips: readonly T[],
	id: TripId | null | undefined,
): T | null {
	return trips.find((t) => t.id === id) ?? trips[0] ?? null;
}
