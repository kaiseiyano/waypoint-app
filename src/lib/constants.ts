// The single place the product name is written, and the app's shared constants (caps, map settings).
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

// The shipper plan: the one real price. Drivers pay nothing.
/** Monthly price of the shipper plan, in integer yen. */
export const MONTHLY_PLAN_YEN = 4500;

// Driver map.
/** Map centre when there are no stops: between Kanazawa and Niigata, as [lng, lat]. */
export const MAP_DEFAULT_CENTER: [number, number] = [137.85, 37.25];
/** Map zoom when there are no stops; shows Hokuriku from Kanazawa to Niigata. */
export const MAP_DEFAULT_ZOOM = 7;
/** Padding in px around the stops when the map is fitted to them. */
export const MAP_FIT_PADDING_PX = 40;
/** Length of the animated refit when the stops change (skipped under reduced motion). */
export const MAP_REFIT_DURATION_MS = 600;
/** Wait this long after the map's container stops resizing before refitting the stops. */
export const MAP_RESIZE_DEBOUNCE_MS = 150;
/** Smallest width and height, in degrees, of the box fitted to the stops, so one stop does not zoom all the way in. */
export const MAP_MIN_BOUNDS_SPAN_DEG = 0.05;
/** OpenFreeMap vector tile source (TileJSON), OpenStreetMap data in the OpenMapTiles schema. */
export const MAP_TILES_URL = "https://tiles.openfreemap.org/planet";
/** OpenFreeMap glyph (font) URL template for map labels. */
export const MAP_GLYPHS_URL =
	"https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
/** Host of the base map's tiles and glyphs; a failed fetch from here is expected offline. */
export const MAP_TILES_HOST = "tiles.openfreemap.org";
/** Attribution HTML the OpenFreeMap tiles require. */
export const MAP_ATTRIBUTION_HTML =
	'<a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">&copy; OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';
