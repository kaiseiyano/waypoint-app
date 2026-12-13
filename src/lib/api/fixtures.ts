// All companies, people and numbers here are simulated demo data.
// Demo day is 2026-12-12. Times are JST in comments, stored as UTC ISO strings (JST = UTC+9).
// Arrays are deliberately in scrambled order: the mock must sort them.
import type {
	Booking,
	Place,
	ShipperId,
	Stop,
	Trip,
	TripUpdate,
} from "@/lib/domain";

export type Fixtures = {
	trips: Trip[];
	stops: Stop[];
	places: Place[];
	/** Fixture-only: the mock looks up a shipper's name here. */
	shippers: { id: ShipperId; name: string }[];
	bookings: Booking[];
	tripUpdates: TripUpdate[];
};

const kanazawa: Place = {
	id: "P-kanazawa",
	name: "Kanazawa depot",
	lngLat: [136.656, 36.578],
};
const hakusan: Place = {
	id: "P-hakusan",
	name: "Hakusan base (Namerikawa)",
	lngLat: [137.341, 36.765],
};
const uozu: Place = { id: "P-uozu", name: "Uozu", lngLat: [137.409, 36.827] };
const nagaoka: Place = {
	id: "P-nagaoka",
	name: "Nagaoka",
	lngLat: [138.851, 37.446],
};
const niigata: Place = {
	id: "P-niigata",
	name: "Niigata produce market",
	lngLat: [139.036, 37.916],
};
const toyama: Place = {
	id: "P-toyama",
	name: "Toyama city",
	lngLat: [137.211, 36.695],
};
const takaoka: Place = {
	id: "P-takaoka",
	name: "Takaoka",
	lngLat: [137.026, 36.754],
};
const joetsu: Place = {
	id: "P-joetsu",
	name: "Joetsu",
	lngLat: [138.236, 37.148],
};

export const defaultFixtures: Fixtures = {
	trips: [
		{
			id: "T-112",
			origin: kanazawa,
			destination: niigata,
			departsAt: "2026-12-12T06:00:00Z", // 15:00 JST
			truckType: "dry",
			capacityPallets: 16,
			loadPallets: 4.3,
			status: "proposed",
			driverId: "D-01",
			dispatchPhone: "076-000-0000", // simulated, not a real number
		},
		{
			id: "T-107",
			origin: kanazawa,
			destination: nagaoka,
			departsAt: "2026-12-12T05:00:00Z", // 14:00 JST
			truckType: "chilled",
			capacityPallets: 16,
			loadPallets: 5,
			status: "approved",
			driverId: "D-02",
		},
	],
	stops: [
		{
			id: "ST-112-4",
			tripId: "T-112",
			sequence: 4,
			place: nagaoka,
			kind: "dropoff",
			arrivesAt: "2026-12-12T09:45:00Z", // 18:45 JST
			summary: "Unload 2 pallets of auto parts",
			bookingIds: ["B-0412"],
			addedByMatching: false,
		},
		{
			id: "ST-112-2",
			tripId: "T-112",
			sequence: 2,
			place: hakusan,
			kind: "handover",
			arrivesAt: "2026-12-12T06:55:00Z", // 15:55 JST
			summary: "Load 1 pallet of peaches (6 farms)",
			bookingIds: ["B-0467"],
			addedByMatching: true,
			addedMinutes: 16,
		},
		{
			id: "ST-112-5",
			tripId: "T-112",
			sequence: 5,
			place: niigata,
			kind: "end",
			arrivesAt: "2026-12-12T10:50:00Z", // 19:50 JST
			summary: "Unload peaches · end of trip",
			bookingIds: ["B-0467"],
			addedByMatching: false,
		},
		{
			id: "ST-112-1",
			tripId: "T-112",
			sequence: 1,
			place: kanazawa,
			kind: "start",
			arrivesAt: "2026-12-12T06:00:00Z", // 15:00 JST
			summary: "Start · 4.3 pallets already on board",
			bookingIds: [],
			addedByMatching: false,
		},
		{
			id: "ST-112-3",
			tripId: "T-112",
			sequence: 3,
			place: uozu,
			kind: "pickup",
			arrivesAt: "2026-12-12T07:20:00Z", // 16:20 JST
			summary: "Load 2 pallets of auto parts",
			bookingIds: ["B-0412"],
			addedByMatching: true,
			addedMinutes: 12,
		},
	],
	places: [niigata, joetsu, kanazawa, uozu, toyama, nagaoka, takaoka, hakusan],
	shippers: [
		{ id: "S-02", name: "Tonami Precision Parts" },
		{ id: "S-01", name: "Hakusan Peach Growers Cooperative" },
	],
	bookings: [
		{
			id: "B-0467",
			shipperId: "S-01",
			shipperName: "Hakusan Peach Growers Cooperative",
			cargo: "Peaches from 6 farms, 1 pallet",
			pallets: 1,
			pickup: hakusan,
			dropoff: niigata,
			readyAt: "2026-12-12T06:30:00Z", // 15:30 JST
			deliverBy: "2026-12-12T12:00:00Z", // 21:00 JST
			chilled: false,
			priority: false,
			priceYen: 6910,
			status: "matched",
		},
		{
			id: "B-0455",
			shipperId: "S-01",
			shipperName: "Hakusan Peach Growers Cooperative",
			cargo: "Dried persimmons, 30 boxes",
			pallets: 1.5,
			pickup: toyama,
			dropoff: joetsu,
			readyAt: "2026-12-13T00:00:00Z", // 09:00 JST on 12-13
			deliverBy: "2026-12-13T09:00:00Z", // 18:00 JST on 12-13
			chilled: false,
			priority: false,
			priceYen: 5690,
			status: "open",
		},
		{
			id: "B-0412",
			shipperId: "S-02",
			shipperName: "Tonami Precision Parts",
			cargo: "Auto parts, 2 pallets",
			pallets: 2,
			pickup: uozu,
			dropoff: nagaoka,
			readyAt: "2026-12-12T07:00:00Z", // 16:00 JST
			deliverBy: "2026-12-12T12:30:00Z", // 21:30 JST
			chilled: false,
			priority: false,
			priceYen: 9710,
			status: "matched",
		},
		{
			id: "B-0431",
			shipperId: "S-01",
			shipperName: "Hakusan Peach Growers Cooperative",
			cargo: "Chilled fruit, 3 pallets",
			pallets: 3,
			pickup: kanazawa,
			dropoff: nagaoka,
			readyAt: "2026-12-12T04:30:00Z", // 13:30 JST
			deliverBy: "2026-12-12T11:00:00Z", // 20:00 JST
			chilled: true,
			priority: false,
			priceYen: 24690,
			status: "confirmed",
		},
	],
	tripUpdates: [
		{
			id: "U-112-1",
			tripId: "T-112",
			at: "2026-12-12T05:21:00Z", // 14:21 JST
			kind: "stops_added",
			addedMinutes: 28,
			stops: [
				{
					stopId: "ST-112-2",
					placeName: hakusan.name,
					kind: "handover",
					addedMinutes: 16,
				},
				{
					stopId: "ST-112-3",
					placeName: uozu.name,
					kind: "pickup",
					addedMinutes: 12,
				},
			],
		},
	],
};
