// Domain types shared by the data layer and the views. Types only, no runtime code.
//
// Conventions:
// - Ids are plain strings, e.g. "T-112" (trip) or "B-0412" (booking).
// - Money is integer yen (`priceYen: number`).
// - Times are ISO 8601 strings in UTC. Format to JST only for display.
// - Loads are in pallets and may be fractional (4.3).
// - Positions are [lng, lat].

export type TripId = string;
export type BookingId = string;
export type PlaceId = string;
export type StopId = string;
export type DriverId = string;
export type ShipperId = string;
export type UserId = string;
export type ThreadId = string;
export type MessageId = string;

/** ISO 8601 in UTC, e.g. "2026-12-12T15:30:00Z". */
export type IsoDateTime = string;
/** [lng, lat] */
export type LngLat = [number, number];

export type Role = "dispatcher" | "shipper" | "driver";

/** The roles a user may choose for themselves. Dispatcher is only granted by an admin. */
export type SelfServiceRole = Exclude<Role, "dispatcher">;

export interface Session {
	userId: UserId;
	displayName: string;
	/** From the Google account. */
	email?: string;
	/** From the Google account. */
	avatarUrl?: string;
	/** Carrier or farm name. */
	org: string;
	/** May be empty: a signed-in user who has not chosen a role yet. */
	roles: Role[];
	driverId?: DriverId;
	shipperId?: ShipperId;
}

/** The fields a user may edit on their own profile. */
export interface ProfilePatch {
	displayName?: string;
	org?: string;
}

export interface Place {
	id: PlaceId;
	name: string;
	lngLat: LngLat;
}

export type TruckType = "dry" | "chilled";

/** Shown in the trips table as En route, No match yet, Proposed, Approved. */
export type TripStatus = "en_route" | "unmatched" | "proposed" | "approved";

export interface Trip {
	id: TripId;
	origin: Place;
	destination: Place;
	departsAt: IsoDateTime;
	truckType: TruckType;
	capacityPallets: number;
	/** Pallets on board before matching. */
	loadPallets: number;
	status: TripStatus;
	driverId: DriverId;
}

export type BookingStatus = "draft" | "open" | "matched" | "confirmed";

export interface Booking {
	id: BookingId;
	shipperId: ShipperId;
	shipperName: string;
	/** Free text, e.g. "Peaches, 40 boxes". */
	cargo: string;
	pallets: number;
	pickup: Place;
	dropoff: Place;
	/** Earliest time the cargo can be picked up. */
	readyAt: IsoDateTime;
	deliverBy: IsoDateTime;
	/** Needs a chilled truck. */
	chilled: boolean;
	/** Medical priority. */
	priority: boolean;
	priceYen: number;
	status: BookingStatus;
}

export interface ProposedMatch {
	bookingId: BookingId;
	/** Extra driving time this booking adds to the trip. */
	addedMinutes: number;
	driverBonusYen: number;
	priceYen: number;
	pickupAt: IsoDateTime;
}

export interface Rejection {
	bookingId: BookingId;
	/** Plain language, e.g. "Needs chilled truck" or "Would add 42 min (cap 30)". */
	reason: string;
}

/** Matching result for one trip. */
export interface MatchProposal {
	tripId: TripId;
	status: "proposed" | "approved";
	loadBeforePallets: number;
	loadAfterPallets: number;
	/** Total extra minutes across all matches. */
	addedMinutes: number;
	driverBonusYen: number;
	carrierEarningsYen: number;
	matches: ProposedMatch[];
	rejections: Rejection[];
}

export type StopKind = "start" | "pickup" | "handover" | "dropoff" | "end";

export interface Stop {
	id: StopId;
	tripId: TripId;
	/** 1-based order within the trip. */
	sequence: number;
	place: Place;
	kind: StopKind;
	arrivesAt: IsoDateTime;
	/** e.g. "Load 2 pallets of auto parts". */
	summary: string;
	bookingIds: BookingId[];
	/** True if this stop exists only because of an approved match. */
	addedByMatching: boolean;
	addedMinutes?: number;
}

// Later this will become a discriminated union to carry the booking read-back card.
export interface ChatMessage {
	id: MessageId;
	threadId: ThreadId;
	sentAt: IsoDateTime;
	from: "shipper" | "assistant" | "system";
	text: string;
}
