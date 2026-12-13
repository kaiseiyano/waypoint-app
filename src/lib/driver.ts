// Driver "truck and shifts" form state and validation. Pure: the caller passes the clock.
// Mirrors the backend's Driver::validate. The app never sends `location`.
import type { Driver, Place, TruckType } from "./domain";
import { isoToJstLocal } from "./format";
import { placeChoiceFor, resolvePlaceChoice } from "./places";
import {
	checkPlace,
	checkWindowRows,
	checkWindows,
	isBlankRow,
	type WindowRow,
} from "./windows";

export interface ShiftRow extends WindowRow {
	/** A known place key, or STORED_PLACE for `storedPlace`. */
	startPlace: string;
	/** The saved start place, kept when it isn't one of the known places. */
	storedPlace?: Place;
}

export interface DriverFormValues {
	truckType: TruckType | "";
	capacityPallets: string;
	shifts: ShiftRow[];
}

export type ShiftRowErrors = Partial<
	Record<"startsAt" | "endsAt" | "startPlace", string>
>;

export interface DriverFormErrors {
	truckType?: string;
	capacityPallets?: string;
	/** Index for index with `shifts`. */
	shifts?: ShiftRowErrors[];
}

const NUMBER = /^(\d+(\.\d+)?|\.\d+)$/;

export function emptyShiftRow(): ShiftRow {
	return { startsAt: "", endsAt: "", startPlace: "" };
}

export function emptyDriverForm(): DriverFormValues {
	return { truckType: "", capacityPallets: "", shifts: [emptyShiftRow()] };
}

/**
 * The form prefilled from saved details, times in JST. Shifts that ended before `now` are
 * left out: the API wants only active and future shifts.
 */
export function toDriverFormValues(
	driver: Driver,
	now: Date,
): DriverFormValues {
	const shifts = driver.availability
		.filter((s) => Date.parse(s.endsAt) > now.getTime())
		.map((s): ShiftRow => ({
			startsAt: isoToJstLocal(s.startsAt),
			endsAt: isoToJstLocal(s.endsAt),
			startPlace: placeChoiceFor(s.startPlace),
			storedPlace: s.startPlace,
		}));
	return {
		truckType: driver.truckType,
		capacityPallets: String(driver.capacityPallets),
		shifts: shifts.length > 0 ? shifts : [emptyShiftRow()],
	};
}

export function hasDriverErrors(errors: DriverFormErrors): boolean {
	const { shifts, ...rest } = errors;
	return (
		Object.values(rest).some(Boolean) ||
		(shifts ?? []).some((row) => row && Object.values(row).some(Boolean))
	);
}

const isBlankShift = (row: ShiftRow) =>
	isBlankRow({
		startsAt: row.startsAt,
		endsAt: row.endsAt,
		startPlace: row.startPlace,
	});

export function parseDriverForm(
	values: DriverFormValues,
): { ok: true; driver: Driver } | { ok: false; errors: DriverFormErrors } {
	const errors: DriverFormErrors = {};

	if (values.truckType !== "dry" && values.truckType !== "chilled")
		errors.truckType = "Choose your truck type.";

	const capacityText = values.capacityPallets.trim();
	const capacity = NUMBER.test(capacityText) ? Number(capacityText) : null;
	if (!capacityText)
		errors.capacityPallets = "Enter how many pallets your truck carries.";
	else if (capacity === null || capacity <= 0)
		errors.capacityPallets = "Use a number above 0.";

	const indexOf = values.shifts
		.map((row, i) => (isBlankShift(row) ? -1 : i))
		.filter((i) => i >= 0);
	const rows = indexOf.map((i) => values.shifts[i]);
	const checked = checkWindowRows(rows);
	const rowErrors: ShiftRowErrors[] = values.shifts.map(() => ({}));
	const places = rows.map((row, i) => {
		const e: ShiftRowErrors = { ...checked.errors[i] };
		const place = resolvePlaceChoice(row.startPlace, row.storedPlace);
		if (!place) e.startPlace = "Choose where the shift starts.";
		rowErrors[indexOf[i]] = e;
		return place;
	});
	if (rowErrors.some((e) => Object.keys(e).length > 0))
		errors.shifts = rowErrors;

	if (
		hasDriverErrors(errors) ||
		capacity === null ||
		(values.truckType !== "dry" && values.truckType !== "chilled") ||
		checked.windows.some((w) => w === null) ||
		places.some((p) => p === null)
	)
		return { ok: false, errors };

	return {
		ok: true,
		driver: {
			truckType: values.truckType,
			capacityPallets: capacity,
			availability: checked.windows.map((w, i) => ({
				startsAt: w!.startsAt,
				endsAt: w!.endsAt,
				startPlace: places[i]!,
			})),
		},
	};
}

/** True when the driver has a position fix inside a shift that is running at `now`. */
export function isOnShift(driver: Driver, now: Date): boolean {
	const fix = driver.location;
	if (!fix) return false;
	const t = now.getTime();
	const seen = Date.parse(fix.observedAt);
	return (
		seen <= t &&
		driver.availability.some((s) => {
			const start = Date.parse(s.startsAt);
			const end = Date.parse(s.endsAt);
			return start <= t && t < end && start <= seen && seen < end;
		})
	);
}

/** The backend's Driver::validate, for the mock API: a message, or null. */
export function checkDriver(driver: Driver, now: Date): string | null {
	if (!(driver.capacityPallets > 0)) return "Truck capacity must be positive.";
	for (const shift of driver.availability) {
		const problem = checkPlace(shift.startPlace);
		if (problem) return problem;
	}
	if (driver.location) {
		const problem = checkPlace({ name: "fix", lngLat: driver.location.lngLat });
		if (problem) return problem;
		if (!isOnShift(driver, now))
			return "Location must be observed during the current shift and cannot be in the future.";
	}
	return checkWindows(driver.availability);
}
