import type {
	ChatMessage,
	DriverId,
	ShipperId,
	Stop,
	Trip,
	TripId,
} from "@/lib/domain";

/** Read-only data contract. A real backend means one new implementation of this. */
export interface WaypointApi {
	/** Today's return trips, sorted by departsAt, then id. */
	listTrips(): Promise<Trip[]>;
	/** One trip by id; rejects with NotFoundError. */
	getTrip(id: TripId): Promise<Trip>;
	/** The driver's trip today, or null if none. */
	getCurrentTrip(driverId: DriverId): Promise<Trip | null>;
	/** Stops of a trip sorted by sequence, then id; rejects with NotFoundError for an unknown trip. */
	listStops(tripId: TripId): Promise<Stop[]>;
	/** The shipper's booking chat (one thread per shipper), sorted by sentAt, then id. */
	listMessages(shipperId: ShipperId): Promise<ChatMessage[]>;
}
