// Domain types shared by the data layer and the views. Types only, no runtime code.
//
// The first section mirrors `components/schemas` in the backend's OpenAPI contract,
// waypoint-backend/openapi.yaml (version 0.2.0), name for name. That file is the
// source of truth: change it first, then these types, never the other way round.
//
// Conventions (from the contract):
// - Ids are plain strings, e.g. "T-112" (trip), "B-0467" (booking), "WH-hakusan" (warehouse).
// - Times are ISO 8601 in UTC with a Z suffix. Format to JST only for display.
// - Loads are in pallets and may be fractional (4.3).
// - Positions are [lng, lat].

// ---- The API contract (openapi.yaml 0.2.0) ----

export type Id = string;
export type BookingId = Id;
export type WarehouseId = Id;
export type TripId = Id;
export type StopId = Id;

/** ISO 8601 in UTC ending in Z, e.g. "2026-12-12T06:00:00Z". */
export type Timestamp = string;
/** WGS84 [longitude, latitude] in decimal degrees. */
export type LngLat = [number, number];

export interface Place {
	name: string;
	lngLat: LngLat;
}

/** One of the shipper's warehouses by id, or a named place. */
export type BookingLocation = { warehouseId: WarehouseId } | Place;

/** Inclusive start, exclusive end; endsAt is later than startsAt. */
export interface TimeWindow {
	startsAt: Timestamp;
	endsAt: Timestamp;
}

export type TruckType = "dry" | "chilled";

/** A shift and where the driver starts it. */
export interface Shift extends TimeWindow {
	startPlace: Place;
}

export interface DriverLocation {
	lngLat: LngLat;
	observedAt: Timestamp;
}

/** `GET` / `PUT /drivers/me`. */
export interface Driver {
	truckType: TruckType;
	capacityPallets: number;
	/** Non-overlapping shifts. An empty array clears availability. */
	availability: Shift[];
	/** Only accepted and returned while on shift. */
	location?: DriverLocation;
}

/** Free storage in a window; zero outside every window. */
export interface Vacancy extends TimeWindow {
	/** At most the warehouse's capacityPallets. */
	availablePallets: number;
}

/** `PUT /warehouses/{warehouseId}`. */
export interface WarehouseInput {
	place: Place;
	capacityPallets: number;
	/** Non-overlapping windows. */
	vacancies: Vacancy[];
}

/** `GET /warehouses`. */
export interface Warehouse extends WarehouseInput {
	warehouseId: WarehouseId;
}

/** Outside dimensions of the packed load, in centimetres. */
export interface Dimensions {
	length: number;
	width: number;
	height: number;
}

/** `POST /bookings`: one load. readyAt precedes deliverBy. */
export interface BookingInput {
	cargo: string;
	pallets: number;
	dimensionsCm: Dimensions;
	pickup: BookingLocation;
	dropoff: BookingLocation;
	readyAt: Timestamp;
	deliverBy: Timestamp;
	/** Needs a chilled truck. */
	chilled: boolean;
}

export type BookingStatus = "pending" | "scheduled" | "unassigned";

/** `GET /bookings` items and the `POST /bookings` response. */
export interface BookingSummary {
	id: BookingId;
	cargo: string;
	status: BookingStatus;
}

/** Direct trip, or a trip with loading or unloading on the way. */
export type DeliveryMethod = "conventional" | "waypoint";

export interface Assignment {
	method: DeliveryMethod;
	pickupAt: Timestamp;
	dropoffAt: Timestamp;
}

/** `GET /bookings/{bookingId}`: the load and its latest planning result. */
export type Booking = { id: BookingId; load: BookingInput } & (
	| { status: "pending" }
	| { status: "scheduled"; assignment: Assignment }
	| { status: "unassigned"; reason: string }
);

export type StopActionType = "load" | "unload";

export interface StopAction {
	type: StopActionType;
	/** A key of the trip's `loads`. */
	bookingId: BookingId;
}

/** Travel from the previous stop, excluding waiting and handling. */
export interface Leg {
	distanceMeters: number;
	travelSeconds: number;
}

export interface Stop {
	id: StopId;
	place: Place;
	arrivesAt: Timestamp;
	departsAt: Timestamp;
	/** Perform in order. At least one. */
	actions: StopAction[];
	/** Absent on the first stop, present on every other. */
	incomingLeg?: Leg;
}

export interface TripLoad {
	cargo: string;
	pallets: number;
}

/** Stops in driving order: load at the first, unload at the last. */
export interface ScheduledTrip {
	id: TripId;
	method: DeliveryMethod;
	/** Cargo by booking id, shared by the load and unload actions. */
	loads: Record<BookingId, TripLoad>;
	/** Conventional: exactly 2. Waypoint: 3 or more. */
	stops: Stop[];
}

/** Increases with every change to the driver's published schedule. */
export type Revision = number;

/** `GET /drivers/me/schedule`. Trips in departure order; replace the old one on every 200. */
export interface DriverSchedule {
	revision: Revision;
	trips: ScheduledTrip[];
}

/** Every error response body. */
export interface ApiErrorBody {
	/** Stable machine-readable code. */
	code: string;
	message: string;
	/** JSON pointer to the invalid field, e.g. "/dimensionsCm/length". */
	field?: string;
}

// ---- The app's own types (sign-in and profile) ----

export type DriverId = string;
export type ShipperId = string;
export type UserId = string;

export type Role = "driver" | "shipper";

export interface Session {
	userId: UserId;
	displayName: string;
	/** From the Google account. */
	email?: string;
	/** From the Google account. */
	avatarUrl?: string;
	/** Carrier or farm name. */
	org: string;
	/** The account's one role; null for a signed-in user who has not chosen yet. */
	role: Role | null;
	driverId?: DriverId;
	shipperId?: ShipperId;
}

/** The fields a user may edit on their own profile. */
export interface ProfilePatch {
	displayName?: string;
	org?: string;
}
