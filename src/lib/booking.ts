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

export function parseBookingForm(
	values: BookingFormValues,
	now: Date,
):
	{ ok: true; input: BookingInput } | { ok: false; errors: BookingFormErrors } {
	const errors: BookingFormErrors = {};
	const nowMs = now.getTime();
	const earliest = nowMs - BOOKING_READY_GRACE_MINUTES * MINUTE_MS;
	const latest = nowMs + BOOKING_MAX_DAYS_AHEAD * DAY_MS;
	const tooFar = `Choose a time within the next ${BOOKING_MAX_DAYS_AHEAD} days.`;

	const cargo = values.cargo.trim();
	if (!cargo) errors.cargo = "Say what you're sending.";
	else if (cargo.length > BOOKING_CARGO_MAX)
		errors.cargo = `Use ${BOOKING_CARGO_MAX} characters or fewer.`;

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
