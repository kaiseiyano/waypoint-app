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

// Simulated pricing, used only by the mock API. The backend owns real prices.
/** Simulated flat fee per booking, in yen. */
export const SIM_PRICE_BASE_YEN = 1000;
/** Simulated rate per pallet per kilometre, in yen. */
export const SIM_PRICE_PER_PALLET_KM_YEN = 30;
/** Simulated price multiplier for cargo that needs a chilled truck. */
export const SIM_PRICE_CHILLED_MULTIPLIER = 1.2;
/** Simulated price multiplier for medical priority. */
export const SIM_PRICE_PRIORITY_MULTIPLIER = 1.1;

// Driver map.
/** Map centre when there are no stops: between Kanazawa and Niigata, as [lng, lat]. */
export const MAP_DEFAULT_CENTER: [number, number] = [137.85, 37.25];
/** Map zoom when there are no stops; shows Hokuriku from Kanazawa to Niigata. */
export const MAP_DEFAULT_ZOOM = 7;
/** Padding in px around the stops when the map is fitted to them. */
export const MAP_FIT_PADDING_PX = 40;
/** Length of the animated refit when the stops change (skipped under reduced motion). */
export const MAP_REFIT_DURATION_MS = 600;
/** Smallest width and height, in degrees, of the box fitted to the stops, so one stop does not zoom all the way in. */
export const MAP_MIN_BOUNDS_SPAN_DEG = 0.05;
/** GSI pale raster tile URL template (XYZ). */
export const GSI_PALE_TILE_URL =
	"https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png";
/** Attribution HTML the GSI tiles require. */
export const GSI_ATTRIBUTION_HTML =
	'<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">地理院タイル</a>';
