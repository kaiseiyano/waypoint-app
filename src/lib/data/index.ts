// The only way views read data. Each hook takes accessors and returns an async memo to read under <Loading>.
// Plain createMemo for now; createProjection (keyed reconciliation) can replace it once mutations land.
import { createMemo } from "solid-js";
import { useApi } from "@/lib/api";
import type { DriverId, ShipperId, TripId } from "@/lib/domain";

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

export function useMessages(shipperId: () => ShipperId) {
	const api = useApi();
	return createMemo(() => api.listMessages(shipperId()));
}
