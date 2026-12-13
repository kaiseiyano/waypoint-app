// Booking form state and validation. Pure: no clock, no DOM. The backend
// enforces the same rules again; this is for user experience.
import {
	BOOKING_CARGO_MAX,
	BOOKING_MAX_DAYS_AHEAD,
	BOOKING_MAX_PALLETS,
	BOOKING_READY_GRACE_MINUTES,
} from "./constants";
import type { BookingInput } from "./domain";
import { jstLocalToIso } from "./format";

/** Raw form state as the inputs give it; times are datetime-local strings in JST. */
export interface BookingFormValues {
	cargo: string;
	pallets: string;
	pickupId: string;
	dropoffId: string;
	readyAt: string;
	deliverBy: string;
	chilled: boolean;
	priority: boolean;
}

export type BookingFormErrors = Partial<
	Record<keyof BookingFormValues, string>
>;

export function emptyBookingForm(): BookingFormValues {
	return {
		cargo: "",
		pallets: "",
		pickupId: "",
		dropoffId: "",
		readyAt: "",
		deliverBy: "",
		chilled: false,
		priority: false,
	};
}

/** Form order of the fields that can have an error; the first one gets focus on a failed submit. */
export const BOOKING_FIELD_ORDER = [
	"cargo",
	"pallets",
	"pickupId",
	"dropoffId",
	"readyAt",
	"deliverBy",
] as const satisfies readonly (keyof BookingFormValues)[];

/** The first field in form order that has an error, or null. */
export function firstInvalidField(
	errors: BookingFormErrors,
): keyof BookingFormValues | null {
	return BOOKING_FIELD_ORDER.find((f) => errors[f]) ?? null;
}

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
// Plain decimals only, as a number input gives them: "2", "2.5", ".5". No signs, exponents or commas.
const DECIMAL = /^(\d+(\.\d+)?|\.\d+)$/;
const ONE_DECIMAL = /^(\d+(\.\d)?|\.\d)$/;

function checkPallets(raw: string): string | null {
	const text = raw.trim();
	if (!text) return "Enter how many pallets.";
	if (text.startsWith("-")) return "Use a number above 0.";
	if (!DECIMAL.test(text)) return "Enter a number, like 2 or 2.5.";
	if (!ONE_DECIMAL.test(text))
		return "Use at most one decimal place, like 2.5.";
	const n = Number(text);
	if (!Number.isFinite(n) || n <= 0) return "Use a number above 0.";
	if (n > BOOKING_MAX_PALLETS)
		return `A booking can be up to ${BOOKING_MAX_PALLETS} pallets.`;
	return null;
}

function checkCargo(cargo: string): string | null {
	if (!cargo) return "Say what you're sending.";
	if (cargo.length > BOOKING_CARGO_MAX)
		return `Use ${BOOKING_CARGO_MAX} characters or fewer.`;
	return null;
}

/** Earliest allowed "ready from" and latest allowed time, as epoch ms. */
function timeWindow(now: Date) {
	const nowMs = now.getTime();
	return {
		earliest: nowMs - BOOKING_READY_GRACE_MINUTES * MINUTE_MS,
		latest: nowMs + BOOKING_MAX_DAYS_AHEAD * DAY_MS,
		tooFar: `Choose a time within the next ${BOOKING_MAX_DAYS_AHEAD} days.`,
	};
}

export function parseBookingForm(
	values: BookingFormValues,
	now: Date,
):
	{ ok: true; input: BookingInput } | { ok: false; errors: BookingFormErrors } {
	const errors: BookingFormErrors = {};
	const { earliest, latest, tooFar } = timeWindow(now);

	const cargo = values.cargo.trim();
	const cargoError = checkCargo(cargo);
	if (cargoError) errors.cargo = cargoError;

	const palletsError = checkPallets(values.pallets);
	if (palletsError) errors.pallets = palletsError;

	if (!values.pickupId) errors.pickupId = "Choose where to pick up.";
	if (!values.dropoffId) errors.dropoffId = "Choose where it's going.";
	else if (values.dropoffId === values.pickupId)
		errors.dropoffId = "Pick-up and delivery can't be the same place.";

	const readyAt = jstLocalToIso(values.readyAt);
	const readyMs = readyAt ? Date.parse(readyAt) : NaN;
	if (!values.readyAt.trim()) errors.readyAt = "Choose when it's ready.";
	else if (!readyAt) errors.readyAt = "Enter a date and time.";
	else if (readyMs < earliest)
		errors.readyAt = "This time has passed. Choose a later time.";
	else if (readyMs > latest) errors.readyAt = tooFar;

	const deliverBy = jstLocalToIso(values.deliverBy);
	const deliverMs = deliverBy ? Date.parse(deliverBy) : NaN;
	if (!values.deliverBy.trim())
		errors.deliverBy = "Choose when it must arrive.";
	else if (!deliverBy) errors.deliverBy = "Enter a date and time.";
	else if (readyAt && deliverMs <= readyMs)
		errors.deliverBy = "Deliver by must be after Ready from.";
	else if (deliverMs > latest) errors.deliverBy = tooFar;

	if (Object.keys(errors).length > 0 || !readyAt || !deliverBy)
		return { ok: false, errors };

	return {
		ok: true,
		input: {
			cargo,
			pallets: Number(values.pallets.trim()),
			pickupId: values.pickupId,
			dropoffId: values.dropoffId,
			readyAt,
			deliverBy,
			chilled: values.chilled,
			priority: values.priority,
		},
	};
}

// A full ISO date-time with a zone ("Z" or "+09:00"). A zone-less value would be read in the machine's own zone.
const ISO_DATE_TIME =
	/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

function isoMs(value: string): number {
	return ISO_DATE_TIME.test(value) ? Date.parse(value) : NaN;
}

/**
 * The first problem with an already-typed input, in plain language, or null.
 * Same rules as parseBookingForm; used by the mock API the way a server would.
 */
export function checkBookingInput(
	input: BookingInput,
	now: Date,
): string | null {
	const { earliest, latest, tooFar } = timeWindow(now);

	const cargoError = checkCargo(
		typeof input.cargo === "string" ? input.cargo.trim() : "",
	);
	if (cargoError) return cargoError;

	const p = input.pallets;
	if (typeof p !== "number" || !Number.isFinite(p) || p <= 0)
		return "Pallets must be a number above 0.";
	if (p > BOOKING_MAX_PALLETS)
		return `A booking can be up to ${BOOKING_MAX_PALLETS} pallets.`;
	if (Math.abs(p * 10 - Math.round(p * 10)) > 1e-9)
		return "Use at most one decimal place for pallets, like 2.5.";

	if (!input.pickupId) return "Choose where to pick up.";
	if (!input.dropoffId) return "Choose where it's going.";
	if (input.dropoffId === input.pickupId)
		return "Pick-up and delivery can't be the same place.";

	const readyMs = isoMs(input.readyAt);
	if (Number.isNaN(readyMs)) return "Ready from is not a valid date and time.";
	const deliverMs = isoMs(input.deliverBy);
	if (Number.isNaN(deliverMs))
		return "Deliver by is not a valid date and time.";
	if (readyMs < earliest) return "Ready from has passed. Choose a later time.";
	if (readyMs > latest) return `Ready from: ${tooFar}`;
	if (deliverMs <= readyMs) return "Deliver by must be after Ready from.";
	if (deliverMs > latest) return `Deliver by: ${tooFar}`;
	return null;
}
