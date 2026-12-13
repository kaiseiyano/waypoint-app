// The only way views read data. Each hook takes accessors and returns an async memo to read under <Loading>.
// Reads are plain createMemo (createProjection can replace it for keyed reconciliation later);
// useCreateBooking is the first mutation, an action. Pages refetch their lists when they mount.
import { action, createMemo } from "solid-js";
import { useApi } from "@/lib/api";
import type {
	Booking,
	BookingInput,
	DriverId,
	ShipperId,
	TripId,
} from "@/lib/domain";

export function useTrips() {
	const api = useApi();
	return createMemo(() => api.listTrips());
}

export function useTrip(id: () => TripId) {
	const api = useApi();
	return createMemo(() => api.getTrip(id()));
}

export function useCurrentTrip(driverId: () => DriverId) {
	const api = useApi();
	return createMemo(() => api.getCurrentTrip(driverId()));
}

export function useStops(tripId: () => TripId) {
	const api = useApi();
	return createMemo(() => api.listStops(tripId()));
}

export function usePlaces() {
	const api = useApi();
	return createMemo(() => api.listPlaces());
}

export function useBookings(shipperId: () => ShipperId) {
	const api = useApi();
	return createMemo(() => api.listBookings(shipperId()));
}

/** Returns an action: `create(shipperId, input)` resolves to the new Booking, or rejects with the api's error unchanged. */
export function useCreateBooking() {
	const api = useApi();
	return action(async function* (
		shipperId: ShipperId,
		input: BookingInput,
	): AsyncGenerator<void, Booking, unknown> {
		const booking = await api.createBooking(shipperId, input);
		yield;
		return booking;
	});
}
