// The single place the product name is written; shared constants (prices, caps, ...) will be added here later.
export const APP_NAME = "Waypoint";

/** The browser tab title for a page, e.g. "Home - Waypoint". */
export const pageTitle = (name: string) => `${name} - ${APP_NAME}`;

/** Longest display name the account form accepts. */
export const PROFILE_NAME_MAX = 80;
/** Longest organisation name the account form accepts. */
export const PROFILE_ORG_MAX = 120;

/** Longest cargo description a booking accepts, in characters. */
export const BOOKING_CARGO_MAX = 120;
/** Most pallets one booking may hold (one truck's capacity). */
export const BOOKING_MAX_PALLETS = 16;
/** "Ready from" may be this many minutes in the past, so a slowly filled form is not rejected. */
export const BOOKING_READY_GRACE_MINUTES = 15;
/** Both booking times must be within this many days from now. */
export const BOOKING_MAX_DAYS_AHEAD = 30;
