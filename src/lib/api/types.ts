import type {
	Booking,
	BookingInput,
	DriverId,
	Place,
	ShipperId,
	Stop,
	Trip,
	TripId,
	TripUpdate,
} from "@/lib/domain";

/** Data contract. Reads plus two mutations, `createBooking` and `startTrip`. A real backend means one new implementation of this. */
export interface WaypointApi {
	/** Today's return trips, sorted by departsAt, then id. */
	listTrips(): Promise<Trip[]>;
	/** One trip by id; rejects with NotFoundError. */
	getTrip(id: TripId): Promise<Trip>;
	/** The driver's trip today, or null if none. */
	getCurrentTrip(driverId: DriverId): Promise<Trip | null>;
	/** Stops of a trip sorted by sequence, then id; rejects with NotFoundError for an unknown trip. */
	listStops(tripId: TripId): Promise<Stop[]>;
	/** Every place a shipper can pick from, sorted by name, then id. */
	listPlaces(): Promise<Place[]>;
	/** That shipper's bookings only, sorted by readyAt, then id. */
	listBookings(shipperId: ShipperId): Promise<Booking[]>;
	/**
	 * Creates an `open` booking. The server sets id, shipperId, shipperName, priceYen and status,
	 * and resolves pickup and dropoff ids to Places. Rejects with ApiError when the input breaks a
	 * rule ("invalid_booking"), a place id is unknown ("unknown_place") or the shipper is unknown ("unknown_shipper").
	 */
	createBooking(shipperId: ShipperId, input: BookingInput): Promise<Booking>;
	/**
	 * Starts a trip: sets `status: "en_route"` and `startedAt` to now, and returns the updated trip.
	 * Later reads show the change. Rejects with NotFoundError for an unknown trip, and with ApiError
	 * ("trip_already_started") if the trip is already en route.
	 */
	startTrip(tripId: TripId): Promise<Trip>;
	/** Schedule updates for a trip, newest first by `at`, then id. `[]` when none; rejects with NotFoundError for an unknown trip. */
	listTripUpdates(tripId: TripId): Promise<TripUpdate[]>;
}
