import type { ChatMessage, Stop, Trip } from "@/lib/domain";
import { NotFoundError } from "./errors";
import type { Fixtures } from "./fixtures";
import type { WaypointApi } from "./types";

const byId = (a: { id: string }, b: { id: string }) =>
	a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
const byTime = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** In-memory WaypointApi with fixed latency; returns deep copies so callers cannot mutate it. */
export function createMockApi(
	fixtures: Fixtures,
	options?: { latencyMs?: number },
): WaypointApi {
	const latencyMs = options?.latencyMs ?? 150;
	const data = structuredClone(fixtures);

	const respond = <T>(compute: () => T): Promise<T> =>
		new Promise<T>((resolve, reject) => {
			setTimeout(() => {
				try {
					resolve(structuredClone(compute()));
				} catch (e) {
					reject(e);
				}
			}, latencyMs);
		});

	const findTrip = (id: string): Trip => {
		const trip = data.trips.find((t) => t.id === id);
		if (!trip) throw new NotFoundError("Trip", id);
		return trip;
	};

	return {
		listTrips: () =>
			respond(() =>
				[...data.trips].sort(
					(a, b) => byTime(a.departsAt, b.departsAt) || byId(a, b),
				),
			),
		getTrip: (id) => respond(() => findTrip(id)),
		getCurrentTrip: (driverId) =>
			respond(
				() =>
					[...data.trips]
						.filter((t) => t.driverId === driverId)
						.sort(
							(a, b) => byTime(a.departsAt, b.departsAt) || byId(a, b),
						)[0] ?? null,
			),
		listStops: (tripId) =>
			respond((): Stop[] => {
				findTrip(tripId);
				return data.stops
					.filter((s) => s.tripId === tripId)
					.sort((a, b) => a.sequence - b.sequence || byId(a, b));
			}),
		listMessages: (shipperId) =>
			respond((): ChatMessage[] =>
				data.messages
					.filter((m) => m.threadId === shipperId)
					.sort((a, b) => byTime(a.sentAt, b.sentAt) || byId(a, b)),
			),
	};
}
