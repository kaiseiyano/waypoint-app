// Booking form state and validation. Pure: no clock, no DOM. The backend
// enforces its own rules again; this is for user experience, and some rules
// (cargo length, pallet cap and decimals, how far ahead) are the app's own.
import {
	BOOKING_CARGO_MAX,
	BOOKING_MAX_DAYS_AHEAD,
	BOOKING_MAX_PALLETS,
	BOOKING_READY_GRACE_MINUTES,
} from "./constants";
import type {
	BookingInput,
	BookingLocation,
	LngLat,
	Warehouse,
} from "./domain";
import { jstLocalToIso } from "./format";
import { knownPlaceByKey, samePoint, toPlace } from "./places";

/** Raw form state as the inputs give it; times are datetime-local strings in JST. */
export interface BookingFormValues {
	cargo: string;
	pallets: string;
	/** Centimetres. */
	length: string;
	width: string;
	height: string;
	/** An encoded location choice: see `warehouseChoice` and `placeChoice`. "" when none. */
	pickup: string;
	dropoff: string;
	readyAt: string;
	deliverBy: string;
	chilled: boolean;
}

export type BookingFormErrors = Partial<
	Record<keyof BookingFormValues, string>
>;

export function emptyBookingForm(): BookingFormValues {
	return {
		cargo: "",
		pallets: "",
		length: "",
		width: "",
		height: "",
		pickup: "",
		dropoff: "",
		readyAt: "",
		deliverBy: "",
		chilled: false,
	};
}

/** Form order of the fields that can have an error; the first one gets focus on a failed submit. */
export const BOOKING_FIELD_ORDER = [
	"cargo",
	"pallets",
	"length",
	"width",
	"height",
	"pickup",
	"dropoff",
	"readyAt",
	"deliverBy",
] as const satisfies readonly (keyof BookingFormValues)[];

export type BookingErrorField = (typeof BOOKING_FIELD_ORDER)[number];

/** The first field in form order that has an error, or null. */
export function firstInvalidField(
	errors: BookingFormErrors,
): keyof BookingFormValues | null {
	return BOOKING_FIELD_ORDER.find((f) => errors[f]) ?? null;
}

// ---- Locations: one select per end, warehouses and known places together ----

const WAREHOUSE_PREFIX = "wh:";
const PLACE_PREFIX = "place:";

/** Select value for one of the shipper's warehouses. */
export const warehouseChoice = (warehouseId: string) =>
	`${WAREHOUSE_PREFIX}${warehouseId}`;
/** Select value for a known place (see `KNOWN_PLACES`). */
export const placeChoice = (key: string) => `${PLACE_PREFIX}${key}`;

/** The API location for a select value, or null when it is empty or names nothing that exists. */
export function decodeLocation(
	value: string,
	warehouses: readonly Warehouse[],
): BookingLocation | null {
	if (value.startsWith(WAREHOUSE_PREFIX)) {
		const id = value.slice(WAREHOUSE_PREFIX.length);
		return warehouses.some((w) => w.warehouseId === id)
			? { warehouseId: id }
			: null;
	}
	if (value.startsWith(PLACE_PREFIX)) {
		const place = knownPlaceByKey(value.slice(PLACE_PREFIX.length));
		return place ? toPlace(place) : null;
	}
	return null;
}

/** Where a location is, or null for a warehouse id that isn't in the list. */
export function locationPoint(
	location: BookingLocation,
	warehouses: readonly Warehouse[],
): LngLat | null {
	if ("warehouseId" in location)
		return (
			warehouses.find((w) => w.warehouseId === location.warehouseId)?.place
				.lngLat ?? null
		);
	return location.lngLat;
}

/** A location's display name: the warehouse's place name (its id if unknown), or the place name. */
export function locationName(
	location: BookingLocation,
	warehouses: readonly Warehouse[],
): string {
	if ("warehouseId" in location)
		return (
			warehouses.find((w) => w.warehouseId === location.warehouseId)?.place
				.name ?? location.warehouseId
		);
	return location.name;
}

// ---- Field checks ----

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

const DIMENSION_WORD = {
	length: "length",
	width: "width",
	height: "height",
} as const;

function checkCentimetres(
	raw: string,
	which: keyof typeof DIMENSION_WORD,
): string | null {
	const text = raw.trim();
	if (!text) return `Enter the ${DIMENSION_WORD[which]} in cm.`;
	if (text.startsWith("-")) return "Use a number above 0.";
	if (!DECIMAL.test(text)) return "Enter a number in cm, like 110.";
	const n = Number(text);
	if (!Number.isFinite(n) || n <= 0) return "Use a number above 0.";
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
	warehouses: readonly Warehouse[],
):
	{ ok: true; input: BookingInput } | { ok: false; errors: BookingFormErrors } {
	const errors: BookingFormErrors = {};
	const { earliest, latest, tooFar } = timeWindow(now);

	const cargo = values.cargo.trim();
	const cargoError = checkCargo(cargo);
	if (cargoError) errors.cargo = cargoError;

	const palletsError = checkPallets(values.pallets);
	if (palletsError) errors.pallets = palletsError;

	for (const which of ["length", "width", "height"] as const) {
		const error = checkCentimetres(values[which], which);
		if (error) errors[which] = error;
	}

	const pickup = decodeLocation(values.pickup, warehouses);
	const dropoff = decodeLocation(values.dropoff, warehouses);
	if (!pickup) errors.pickup = "Choose where to pick up.";
	if (!dropoff) errors.dropoff = "Choose where it's going.";
	else if (pickup) {
		const a = locationPoint(pickup, warehouses);
		const b = locationPoint(dropoff, warehouses);
		if (values.pickup === values.dropoff || (a && b && samePoint(a, b)))
			errors.dropoff = "Pick-up and delivery can't be the same place.";
	}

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

	if (
		Object.keys(errors).length > 0 ||
		!readyAt ||
		!deliverBy ||
		!pickup ||
		!dropoff
	)
		return { ok: false, errors };

	return {
		ok: true,
		input: {
			cargo,
			pallets: Number(values.pallets.trim()),
			dimensionsCm: {
				length: Number(values.length.trim()),
				width: Number(values.width.trim()),
				height: Number(values.height.trim()),
			},
			pickup,
			dropoff,
			readyAt,
			deliverBy,
			chilled: values.chilled,
		},
	};
}

/**
 * The form field a 422's `field` pointer names ("/dimensionsCm/length" -> "length",
 * "/pickup/lngLat" -> "pickup"), or null when it names none of them.
 */
export function fieldFromPointer(
	pointer: string | undefined,
): BookingErrorField | null {
	if (!pointer) return null;
	const [first, second] = pointer.split("/").slice(1);
	switch (first) {
		case "cargo":
		case "pallets":
		case "pickup":
		case "dropoff":
		case "readyAt":
		case "deliverBy":
			return first;
		case "dimensionsCm":
			return second === "length" || second === "width" || second === "height"
				? second
				: "length";
		default:
			return null;
	}
}

// A full ISO date-time in UTC with a Z, as the API requires.
const UTC_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$/;

function isoMs(value: unknown): number {
	return typeof value === "string" && UTC_DATE_TIME.test(value)
		? Date.parse(value)
		: NaN;
}

const positive = (n: unknown): n is number =>
	typeof n === "number" && Number.isFinite(n) && n > 0;

function checkLocation(
	location: BookingLocation | undefined,
	field: string,
	label: string,
): { field: string; message: string } | null {
	if (!location || typeof location !== "object")
		return { field, message: `Choose ${label}.` };
	if ("warehouseId" in location)
		return typeof location.warehouseId === "string" && location.warehouseId
			? null
			: { field: `${field}/warehouseId`, message: `Choose ${label}.` };
	if (typeof location.name !== "string" || !location.name.trim())
		return { field: `${field}/name`, message: "A place name is required." };
	const [lng, lat] = Array.isArray(location.lngLat) ? location.lngLat : [];
	if (
		typeof lng !== "number" ||
		typeof lat !== "number" ||
		lng < -180 ||
		lng > 180 ||
		lat < -90 ||
		lat > 90
	)
		return {
			field: `${field}/lngLat`,
			message: "Expected [longitude, latitude] in degrees.",
		};
	return null;
}

/**
 * The first problem with an already-typed input, or null: a JSON pointer to the
 * field and a plain-language message. Same rules as parseBookingForm, minus
 * warehouse lookups; used by the mock API the way a server would.
 */
export function checkBookingInput(
	input: BookingInput,
	now: Date,
): { field: string; message: string } | null {
	const { earliest, latest, tooFar } = timeWindow(now);

	const cargoError = checkCargo(
		typeof input.cargo === "string" ? input.cargo.trim() : "",
	);
	if (cargoError) return { field: "/cargo", message: cargoError };

	const p = input.pallets;
	if (!positive(p))
		return { field: "/pallets", message: "Pallets must be a number above 0." };
	if (p > BOOKING_MAX_PALLETS)
		return {
			field: "/pallets",
			message: `A booking can be up to ${BOOKING_MAX_PALLETS} pallets.`,
		};
	if (Math.abs(p * 10 - Math.round(p * 10)) > 1e-9)
		return {
			field: "/pallets",
			message: "Use at most one decimal place for pallets, like 2.5.",
		};

	for (const which of ["length", "width", "height"] as const)
		if (!positive(input.dimensionsCm?.[which]))
			return {
				field: `/dimensionsCm/${which}`,
				message: `The ${which} must be a number of centimetres above 0.`,
			};

	const pickupProblem = checkLocation(
		input.pickup,
		"/pickup",
		"a pick-up place",
	);
	if (pickupProblem) return pickupProblem;
	const dropoffProblem = checkLocation(
		input.dropoff,
		"/dropoff",
		"a delivery place",
	);
	if (dropoffProblem) return dropoffProblem;

	const readyMs = isoMs(input.readyAt);
	if (Number.isNaN(readyMs))
		return { field: "/readyAt", message: "Use a UTC timestamp ending in Z." };
	const deliverMs = isoMs(input.deliverBy);
	if (Number.isNaN(deliverMs))
		return { field: "/deliverBy", message: "Use a UTC timestamp ending in Z." };
	if (readyMs < earliest)
		return {
			field: "/readyAt",
			message: "Ready from has passed. Choose a later time.",
		};
	if (readyMs > latest)
		return { field: "/readyAt", message: `Ready from: ${tooFar}` };
	if (deliverMs <= readyMs)
		return {
			field: "/deliverBy",
			message: "Deliver by must be after Ready from.",
		};
	if (deliverMs > latest)
		return { field: "/deliverBy", message: `Deliver by: ${tooFar}` };
	return null;
}
