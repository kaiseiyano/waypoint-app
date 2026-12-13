// The only way views read data. Each read hook returns an async memo to read under <Loading>;
// the token identifies the caller, so no hook takes a shipper or driver id.
// Live reads stream through `from()`, which closes the stream (and aborts its request)
// when the memo re-runs or is disposed. Writes are actions.
import {
	action,
	createMemo,
	from,
	refresh,
	type Accessor,
	type Refreshable,
} from "solid-js";
import { useApi, type SaveResult } from "@/lib/api";
import { pollWhile, watchSchedule } from "@/lib/api/poll";
import type {
	BookingId,
	BookingInput,
	BookingSummary,
	Driver,
	Warehouse,
	WarehouseId,
	WarehouseInput,
} from "@/lib/domain";

const isPending = (b: { status: string }) => b.status === "pending";

/** The shipper's bookings, newest first; polled with backoff while any is still being planned. */
export function useBookings() {
	const api = useApi();
	return createMemo(() =>
		from(
			pollWhile(
				(signal) => api.listBookings({ signal }),
				(list) => list.some(isPending),
			),
		),
	);
}

/** One booking with its planning result; polled with backoff while it is pending. */
export function useBooking(id: () => BookingId) {
	const api = useApi();
	return createMemo(() => {
		const bookingId = id();
		return from(
			pollWhile((signal) => api.getBooking(bookingId, { signal }), isPending),
		);
	});
}

/** The shipper's warehouses, sorted by id. */
export function useWarehouses() {
	const api = useApi();
	return createMemo(() => api.listWarehouses());
}

/** The driver's truck and shifts, or null before they are first saved. */
export function useDriver() {
	const api = useApi();
	return createMemo(() => api.getDriver());
}

/** The driver's schedule, kept current by long-polling: every new revision replaces the last. */
export function useSchedule() {
	const api = useApi();
	return createMemo(() => from(watchSchedule(api)));
}

/** Returns an action: `create(input)` resolves to the new booking's summary, or rejects with the api's error unchanged. */
export function useCreateBooking() {
	const api = useApi();
	return action(async function* (
		input: BookingInput,
	): AsyncGenerator<void, BookingSummary, unknown> {
		const summary = await api.createBooking(input);
		yield;
		return summary;
	});
}

/**
 * Returns an action: `save(id, input)` registers or replaces a warehouse, then quietly
 * refreshes `warehouses` (the memo from `useWarehouses`). Rejects with the api's error unchanged.
 */
export function useSaveWarehouse(
	warehouses: Refreshable<Accessor<Warehouse[]>>,
) {
	const api = useApi();
	return action(async function* (
		id: WarehouseId,
		input: WarehouseInput,
	): AsyncGenerator<void, SaveResult, unknown> {
		const result = await api.putWarehouse(id, input);
		refresh(warehouses);
		yield;
		return result;
	});
}

/**
 * Returns an action: `save(driver)` registers or replaces the truck and shifts, then quietly
 * refreshes `driver` (the memo from `useDriver`). Rejects with the api's error unchanged.
 */
export function useSaveDriver(driver: Refreshable<Accessor<Driver | null>>) {
	const api = useApi();
	return action(async function* (
		input: Driver,
	): AsyncGenerator<void, SaveResult, unknown> {
		const result = await api.updateDriver(input);
		refresh(driver);
		yield;
		return result;
	});
}
