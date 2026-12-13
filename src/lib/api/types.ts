import type {
	Booking,
	BookingId,
	BookingInput,
	BookingSummary,
	Driver,
	DriverSchedule,
	Revision,
	Warehouse,
	WarehouseId,
	WarehouseInput,
} from "@/lib/domain";

/** What a PUT did: 201 registered a new record, 204 replaced the old one. */
export type SaveResult = "created" | "replaced";

export interface RequestOptions {
	signal?: AbortSignal;
}

/**
 * Data contract: one method per operation in waypoint-backend/openapi.yaml (0.2.0).
 * The caller is whoever the access token says, so no method takes a shipper or driver id.
 * Every failure rejects with ApiError (NotFoundError for a 404).
 */
export interface WaypointApi {
	/** `listBookings`: the shipper's loads, newest first. Use getBooking for details. */
	listBookings(options?: RequestOptions): Promise<BookingSummary[]>;
	/** `getBooking`: one load and its latest planning result. Rejects with NotFoundError. */
	getBooking(id: BookingId, options?: RequestOptions): Promise<Booking>;
	/** `createBooking`: stores the load and starts planning. Rejects with ApiError (422) on invalid input. */
	createBooking(input: BookingInput): Promise<BookingSummary>;
	/** `listWarehouses`: the shipper's warehouses, sorted by id. */
	listWarehouses(options?: RequestOptions): Promise<Warehouse[]>;
	/** `putWarehouse`: registers or replaces a warehouse and its vacancy windows. */
	putWarehouse(id: WarehouseId, input: WarehouseInput): Promise<SaveResult>;
	/** `getDriver`: the driver's truck and shifts, or null if they were never registered (404). */
	getDriver(options?: RequestOptions): Promise<Driver | null>;
	/** `updateDriver`: registers or replaces the truck and shifts. */
	updateDriver(driver: Driver): Promise<SaveResult>;
	/**
	 * `getDriverSchedule`. Without `after`: the current schedule at once. With `after`: the new
	 * schedule as soon as the revision moves past it, or null if nothing changed before the
	 * server's timeout (204); then ask again with the same revision.
	 */
	getSchedule(
		options?: RequestOptions & { after?: Revision },
	): Promise<DriverSchedule | null>;
}
