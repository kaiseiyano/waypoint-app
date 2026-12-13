// All companies, people and numbers here are simulated demo data.
// Demo day is 2026-12-12. Times are JST in comments, stored as UTC (JST = UTC+9).
// Wherever waypoint-backend/openapi.yaml (0.2.0) has an example, it is copied here verbatim
// (marked "spec example"), so the mock serves exactly the shapes the backend documents.
import type {
	Booking,
	Driver,
	DriverId,
	DriverSchedule,
	ShipperId,
	Warehouse,
} from "@/lib/domain";

export interface FixtureBooking {
	owner: ShipperId;
	booking: Booking;
}

export interface Fixtures {
	/** Each shipper's warehouses. */
	warehouses: Record<ShipperId, Warehouse[]>;
	/** Every shipper's bookings, in registration order (oldest first). */
	bookings: FixtureBooking[];
	drivers: Record<DriverId, Driver>;
	schedules: Record<DriverId, DriverSchedule>;
}

/** Spec example: `GET /drivers/me/schedule`, "waypoint". */
export const waypointSchedule = {
	revision: 7,
	trips: [
		{
			id: "T-112",
			method: "waypoint",
			loads: {
				"B-0412": { cargo: "Auto parts", pallets: 2 },
				"B-0467": { cargo: "Peaches", pallets: 1 },
			},
			stops: [
				{
					id: "ST-112-1",
					place: { name: "Kanazawa depot", lngLat: [136.656, 36.578] },
					arrivesAt: "2026-12-12T05:50:00Z", // 14:50 JST
					departsAt: "2026-12-12T06:00:00Z",
					actions: [{ type: "load", bookingId: "B-0412" }],
				},
				{
					id: "ST-112-2",
					place: { name: "Hakusan base", lngLat: [137.341, 36.765] },
					arrivesAt: "2026-12-12T06:55:00Z", // 15:55 JST
					departsAt: "2026-12-12T07:05:00Z",
					actions: [{ type: "load", bookingId: "B-0467" }],
					incomingLeg: { distanceMeters: 71000, travelSeconds: 3300 },
				},
				{
					id: "ST-112-3",
					place: { name: "Nagaoka", lngLat: [138.851, 37.446] },
					arrivesAt: "2026-12-12T09:45:00Z", // 18:45 JST
					departsAt: "2026-12-12T09:55:00Z",
					actions: [{ type: "unload", bookingId: "B-0412" }],
					incomingLeg: { distanceMeters: 181000, travelSeconds: 9600 },
				},
				{
					id: "ST-112-4",
					place: { name: "Niigata market", lngLat: [139.036, 37.916] },
					arrivesAt: "2026-12-12T10:50:00Z", // 19:50 JST
					departsAt: "2026-12-12T11:00:00Z",
					actions: [{ type: "unload", bookingId: "B-0467" }],
					incomingLeg: { distanceMeters: 65000, travelSeconds: 3300 },
				},
			],
		},
	],
} satisfies DriverSchedule;

/** Spec example: `GET /drivers/me/schedule`, "conventional". */
export const conventionalSchedule = {
	revision: 3,
	trips: [
		{
			id: "T-107",
			method: "conventional",
			loads: { "B-0401": { cargo: "Dairy", pallets: 5 } },
			stops: [
				{
					id: "ST-107-1",
					place: { name: "Kanazawa depot", lngLat: [136.656, 36.578] },
					arrivesAt: "2026-12-12T04:50:00Z", // 13:50 JST
					departsAt: "2026-12-12T05:00:00Z",
					actions: [{ type: "load", bookingId: "B-0401" }],
				},
				{
					id: "ST-107-2",
					place: { name: "Nagaoka", lngLat: [138.851, 37.446] },
					arrivesAt: "2026-12-12T08:30:00Z", // 17:30 JST
					departsAt: "2026-12-12T08:40:00Z",
					actions: [{ type: "unload", bookingId: "B-0401" }],
					incomingLeg: { distanceMeters: 248000, travelSeconds: 12600 },
				},
			],
		},
	],
} satisfies DriverSchedule;

/** Spec example: `PUT /warehouses/{warehouseId}` for WH-hakusan, as `GET /warehouses` returns it. */
export const hakusanWarehouse = {
	warehouseId: "WH-hakusan",
	place: { name: "Hakusan base", lngLat: [137.341, 36.765] },
	capacityPallets: 80,
	vacancies: [
		{
			startsAt: "2026-12-12T04:00:00Z", // 13:00 JST
			endsAt: "2026-12-12T09:00:00Z", // 18:00 JST
			availablePallets: 12.5,
		},
	],
} satisfies Warehouse;

/** Spec example: `GET /bookings/{bookingId}` for B-0467. */
export const peachesBooking = {
	id: "B-0467",
	load: {
		cargo: "Peaches",
		pallets: 1,
		dimensionsCm: { length: 110, width: 110, height: 95 },
		pickup: { warehouseId: "WH-hakusan" },
		dropoff: { name: "Niigata market", lngLat: [139.036, 37.916] },
		readyAt: "2026-12-12T05:00:00Z", // 14:00 JST
		deliverBy: "2026-12-12T12:00:00Z", // 21:00 JST
		chilled: false,
	},
	status: "scheduled",
	assignment: {
		method: "waypoint",
		pickupAt: "2026-12-12T06:55:00Z", // 15:55 JST
		dropoffAt: "2026-12-12T10:50:00Z", // 19:50 JST
	},
} satisfies Booking;

/** Spec example: `PUT /drivers/me` for the demo driver. */
export const demoDriver = {
	truckType: "dry",
	capacityPallets: 16,
	availability: [
		{
			startsAt: "2026-12-12T05:30:00Z", // 14:30 JST
			endsAt: "2026-12-12T12:30:00Z", // 21:30 JST
			startPlace: { name: "Kanazawa depot", lngLat: [136.656, 36.578] },
		},
	],
	location: { lngLat: [136.656, 36.578], observedAt: "2026-12-12T05:35:00Z" },
} satisfies Driver;

export const defaultFixtures: Fixtures = {
	warehouses: {
		"S-01": [hakusanWarehouse],
		"S-02": [],
	},
	bookings: [
		{
			// The "unassigned" entry of the spec's listBookings example, with a load to match.
			owner: "S-01",
			booking: {
				id: "B-0317",
				load: {
					cargo: "Apples",
					pallets: 3,
					dimensionsCm: { length: 110, width: 110, height: 120 },
					pickup: { warehouseId: "WH-hakusan" },
					dropoff: { name: "Joetsu", lngLat: [138.236, 37.148] },
					readyAt: "2026-12-12T09:00:00Z", // 18:00 JST
					deliverBy: "2026-12-12T11:00:00Z", // 20:00 JST
					chilled: true,
				},
				status: "unassigned",
				reason: "No suitable driver is available during the requested window.",
			},
		},
		{
			// T-107's load (spec conventional example).
			owner: "S-02",
			booking: {
				id: "B-0401",
				load: {
					cargo: "Dairy",
					pallets: 5,
					dimensionsCm: { length: 110, width: 110, height: 150 },
					pickup: { name: "Kanazawa depot", lngLat: [136.656, 36.578] },
					dropoff: { name: "Nagaoka", lngLat: [138.851, 37.446] },
					readyAt: "2026-12-12T04:30:00Z", // 13:30 JST
					deliverBy: "2026-12-12T09:00:00Z", // 18:00 JST
					chilled: true,
				},
				status: "scheduled",
				assignment: {
					method: "conventional",
					pickupAt: "2026-12-12T04:50:00Z",
					dropoffAt: "2026-12-12T08:30:00Z",
				},
			},
		},
		{
			// T-112's first load (spec waypoint example).
			owner: "S-02",
			booking: {
				id: "B-0412",
				load: {
					cargo: "Auto parts",
					pallets: 2,
					dimensionsCm: { length: 120, width: 100, height: 110 },
					pickup: { name: "Kanazawa depot", lngLat: [136.656, 36.578] },
					dropoff: { name: "Nagaoka", lngLat: [138.851, 37.446] },
					readyAt: "2026-12-12T05:30:00Z", // 14:30 JST
					deliverBy: "2026-12-12T11:00:00Z", // 20:00 JST
					chilled: false,
				},
				status: "scheduled",
				assignment: {
					method: "waypoint",
					pickupAt: "2026-12-12T05:50:00Z",
					dropoffAt: "2026-12-12T09:45:00Z",
				},
			},
		},
		{ owner: "S-01", booking: peachesBooking },
	],
	drivers: {
		"D-01": demoDriver,
		"D-02": {
			truckType: "chilled",
			capacityPallets: 12,
			availability: [
				{
					startsAt: "2026-12-12T04:30:00Z", // 13:30 JST
					endsAt: "2026-12-12T10:00:00Z", // 19:00 JST
					startPlace: { name: "Kanazawa depot", lngLat: [136.656, 36.578] },
				},
			],
		},
	},
	schedules: {
		"D-01": waypointSchedule,
		"D-02": conventionalSchedule,
	},
};
