// Warehouse form state and validation. Pure: no clock, no DOM. Mirrors the backend's
// Warehouse::validate; the code format is the app's own rule.
import type { Place, Warehouse, WarehouseInput } from "./domain";
import { isoToJstLocal } from "./format";
import { placeChoiceFor, resolvePlaceChoice } from "./places";
import {
	checkPlace,
	checkWindowRows,
	checkWindows,
	isBlankRow,
	type WindowRow,
} from "./windows";

export interface VacancyRow extends WindowRow {
	availablePallets: string;
}

export interface WarehouseFormValues {
	/** The shipper's own code, e.g. "WH-hakusan". Fixed once the warehouse exists. */
	warehouseId: string;
	name: string;
	/** A known place key, or STORED_PLACE for `storedPlace`. */
	place: string;
	/** The saved place, kept when it isn't one of the known places. */
	storedPlace?: Place;
	capacityPallets: string;
	vacancies: VacancyRow[];
}

export type VacancyRowErrors = Partial<Record<keyof VacancyRow, string>>;

export interface WarehouseFormErrors {
	warehouseId?: string;
	name?: string;
	place?: string;
	capacityPallets?: string;
	/** Index for index with `vacancies`. */
	vacancies?: VacancyRowErrors[];
}

export const WAREHOUSE_CODE_MAX = 40;
const CODE = /^[A-Za-z0-9_-]+$/;
const NUMBER = /^(\d+(\.\d+)?|\.\d+)$/;

export function emptyVacancyRow(): VacancyRow {
	return { startsAt: "", endsAt: "", availablePallets: "" };
}

export function emptyWarehouseForm(): WarehouseFormValues {
	return {
		warehouseId: "",
		name: "",
		place: "",
		capacityPallets: "",
		vacancies: [emptyVacancyRow()],
	};
}

/** The form prefilled from a saved warehouse, times in JST. */
export function toWarehouseFormValues(w: Warehouse): WarehouseFormValues {
	return {
		warehouseId: w.warehouseId,
		name: w.place.name,
		place: placeChoiceFor(w.place),
		storedPlace: w.place,
		capacityPallets: String(w.capacityPallets),
		vacancies: w.vacancies.map((v) => ({
			startsAt: isoToJstLocal(v.startsAt),
			endsAt: isoToJstLocal(v.endsAt),
			availablePallets: String(v.availablePallets),
		})),
	};
}

function parseNumber(raw: string): number | null {
	const text = raw.trim();
	return NUMBER.test(text) ? Number(text) : null;
}

/** True when there is at least one error anywhere in the form. */
export function hasWarehouseErrors(errors: WarehouseFormErrors): boolean {
	const { vacancies, ...rest } = errors;
	return (
		Object.values(rest).some(Boolean) ||
		(vacancies ?? []).some((row) => row && Object.values(row).some(Boolean))
	);
}

/**
 * Checks the form. `existingIds` are the shipper's other warehouse codes; pass them when
 * adding, so a new warehouse can't silently replace one (PUT replaces).
 */
export function parseWarehouseForm(
	values: WarehouseFormValues,
	options?: { existingIds?: readonly string[] },
):
	| { ok: true; warehouseId: string; input: WarehouseInput }
	| { ok: false; errors: WarehouseFormErrors } {
	const errors: WarehouseFormErrors = {};

	const warehouseId = values.warehouseId.trim();
	if (!warehouseId) errors.warehouseId = "Enter a code for this warehouse.";
	else if (!CODE.test(warehouseId))
		errors.warehouseId =
			"Use letters, numbers, hyphens or underscores, like WH-hakusan.";
	else if (warehouseId.length > WAREHOUSE_CODE_MAX)
		errors.warehouseId = `Use ${WAREHOUSE_CODE_MAX} characters or fewer.`;
	else if (options?.existingIds?.includes(warehouseId))
		errors.warehouseId = "You already have a warehouse with this code.";

	const name = values.name.trim();
	if (!name) errors.name = "Enter the warehouse's name.";

	const place = resolvePlaceChoice(values.place, values.storedPlace);
	if (!place) errors.place = "Choose where the warehouse is.";

	const capacity = parseNumber(values.capacityPallets);
	if (!values.capacityPallets.trim())
		errors.capacityPallets = "Enter how many pallets it holds.";
	else if (capacity === null || capacity <= 0)
		errors.capacityPallets = "Use a number above 0.";

	const rows = values.vacancies.filter((row) => !isBlankRow(row));
	const indexOf = values.vacancies
		.map((row, i) => (isBlankRow(row) ? -1 : i))
		.filter((i) => i >= 0);
	const checked = checkWindowRows(rows);
	const rowErrors: VacancyRowErrors[] = values.vacancies.map(() => ({}));
	const available = rows.map((row, i) => {
		const e: VacancyRowErrors = { ...checked.errors[i] };
		const n = parseNumber(row.availablePallets);
		if (!row.availablePallets.trim())
			e.availablePallets = "Enter the free pallet spaces.";
		else if (n === null) e.availablePallets = "Enter a number, like 12.5.";
		else if (capacity !== null && capacity > 0 && n > capacity)
			e.availablePallets = "This is more than the warehouse holds.";
		rowErrors[indexOf[i]] = e;
		return n;
	});
	if (rowErrors.some((e) => Object.keys(e).length > 0))
		errors.vacancies = rowErrors;

	if (
		hasWarehouseErrors(errors) ||
		!place ||
		capacity === null ||
		checked.windows.some((w) => w === null) ||
		available.some((n) => n === null)
	)
		return { ok: false, errors };

	return {
		ok: true,
		warehouseId,
		input: {
			place: { name, lngLat: place.lngLat },
			capacityPallets: capacity,
			vacancies: checked.windows.map((w, i) => ({
				startsAt: w!.startsAt,
				endsAt: w!.endsAt,
				availablePallets: available[i]!,
			})),
		},
	};
}

/** The backend's Warehouse::validate, for the mock API: a message, or null. */
export function checkWarehouseInput(input: WarehouseInput): string | null {
	const placeProblem = checkPlace(input.place);
	if (placeProblem) return placeProblem;
	if (
		!(input.capacityPallets > 0) ||
		input.vacancies.some(
			(v) =>
				!(
					v.availablePallets >= 0 && v.availablePallets <= input.capacityPallets
				),
		)
	)
		return "Check warehouse capacity and free pallet counts.";
	return checkWindows(input.vacancies);
}
