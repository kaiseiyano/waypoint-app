import { checkBookingInput } from "@/lib/booking";
import type { Booking, Stop, Trip, TripUpdate } from "@/lib/domain";
import { ApiError, NotFoundError } from "./errors";
import type { Fixtures } from "./fixtures";
import { distanceKm, estimatePriceYen } from "./pricing";
import type { WaypointApi } from "./types";

const byId = (a: { id: string }, b: { id: string }) =>
	a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
const byTime = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** In-memory WaypointApi with fixed latency; returns deep copies so callers cannot mutate it. */
export function createMockApi(
	fixtures: Fixtures,
	options?: { latencyMs?: number; now?: () => Date },
): WaypointApi {
	const latencyMs = options?.latencyMs ?? 150;
	const now = options?.now ?? (() => new Date());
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

	const nextBookingId = (): string => {
		const highest = data.bookings.reduce((max, b) => {
			const n = Number(/^B-(\d+)$/.exec(b.id)?.[1]);
			return Number.isFinite(n) && n > max ? n : max;
		}, 0);
		return `B-${String(highest + 1).padStart(4, "0")}`;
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
		listPlaces: () =>
			respond(() =>
				[...data.places].sort(
					(a, b) =>
						(a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || byId(a, b),
				),
			),
		listBookings: (shipperId) =>
			respond(() =>
				data.bookings
					.filter((b) => b.shipperId === shipperId)
					.sort((a, b) => byTime(a.readyAt, b.readyAt) || byId(a, b)),
			),
		createBooking: (shipperId, input) =>
			respond((): Booking => {
				const shipper = data.shippers.find((s) => s.id === shipperId);
				if (!shipper)
					throw new ApiError(
						"unknown_shipper",
						"We couldn't find your shipper account.",
					);
				const problem = checkBookingInput(input, now());
				if (problem) throw new ApiError("invalid_booking", problem);
				const pickup = data.places.find((p) => p.id === input.pickupId);
				const dropoff = data.places.find((p) => p.id === input.dropoffId);
				if (!pickup || !dropoff)
					throw new ApiError(
						"unknown_place",
						"That pick-up or delivery place isn't available. Choose another.",
					);
				const booking: Booking = {
					id: nextBookingId(),
					shipperId,
					shipperName: shipper.name,
					cargo: input.cargo.trim(),
					pallets: input.pallets,
					pickup: structuredClone(pickup),
					dropoff: structuredClone(dropoff),
					readyAt: input.readyAt,
					deliverBy: input.deliverBy,
					chilled: input.chilled,
					priority: input.priority,
					priceYen: estimatePriceYen({
						pallets: input.pallets,
						chilled: input.chilled,
						priority: input.priority,
						distanceKm: distanceKm(pickup.lngLat, dropoff.lngLat),
					}),
					status: "open",
				};
				data.bookings.push(booking);
				return booking;
			}),
		startTrip: (tripId) =>
			respond((): Trip => {
				const trip = findTrip(tripId);
				if (trip.status === "en_route")
					throw new ApiError(
						"trip_already_started",
						"This trip has already started.",
					);
				trip.status = "en_route";
				trip.startedAt = now()
					.toISOString()
					.replace(/\.\d{3}Z$/, "Z");
				return trip;
			}),
		listTripUpdates: (tripId) =>
			respond((): TripUpdate[] => {
				findTrip(tripId);
				return data.tripUpdates
					.filter((u) => u.tripId === tripId)
					.sort((a, b) => byTime(b.at, a.at) || byId(a, b));
			}),
	};
}
