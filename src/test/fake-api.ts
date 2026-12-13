// A WaypointApi for component tests: every call fails loudly unless the test
// supplies it, so a test shows exactly which endpoints a view uses.
import type { WaypointApi } from "@/lib/api";

export function fakeApi(overrides: Partial<WaypointApi> = {}): WaypointApi {
	const unused = (name: keyof WaypointApi) => async (): Promise<never> => {
		throw new Error(`fakeApi: ${name} was called but not faked.`);
	};
	return {
		listBookings: unused("listBookings"),
		getBooking: unused("getBooking"),
		createBooking: unused("createBooking"),
		listWarehouses: unused("listWarehouses"),
		putWarehouse: unused("putWarehouse"),
		getDriver: unused("getDriver"),
		updateDriver: unused("updateDriver"),
		getSchedule: unused("getSchedule"),
		...overrides,
	};
}
