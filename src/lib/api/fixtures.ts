// All companies, people and numbers here are simulated demo data.
// Demo day is 2026-12-12. Times are JST in comments, stored as UTC ISO strings (JST = UTC+9).
// Arrays are deliberately in scrambled order: the mock must sort them.
import type { ChatMessage, Place, Stop, Trip } from "@/lib/domain";

export type Fixtures = {
	trips: Trip[];
	stops: Stop[];
	messages: ChatMessage[];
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
	messages: [
		{
			id: "M-02",
			threadId: "S-01",
			sentAt: "2026-12-12T04:52:30Z", // 13:52:30 JST
			from: "assistant",
			text: "Thanks! When does it need to reach Niigata?",
		},
		{
			id: "M-01",
			threadId: "S-01",
			sentAt: "2026-12-12T04:52:00Z", // 13:52 JST
			from: "shipper",
			text: "40 boxes of peaches, ready 2pm, Toyama to Niigata",
		},
	],
};
