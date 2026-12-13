// Simulated pricing used by the mock API. The backend owns real pricing.
import {
	SIM_PRICE_BASE_YEN,
	SIM_PRICE_CHILLED_MULTIPLIER,
	SIM_PRICE_PER_PALLET_KM_YEN,
	SIM_PRICE_PRIORITY_MULTIPLIER,
} from "@/lib/constants";
import type { LngLat } from "@/lib/domain";

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Straight-line (haversine) distance in km between two [lng, lat] points. */
export function distanceKm(a: LngLat, b: LngLat): number {
	const dLat = toRad(b[1] - a[1]);
	const dLng = toRad(b[0] - a[0]);
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
	return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Simulated price in integer yen, rounded to the nearest 10. */
export function estimatePriceYen(args: {
	pallets: number;
	chilled: boolean;
	priority: boolean;
	distanceKm: number;
}): number {
	let price =
		SIM_PRICE_BASE_YEN +
		args.pallets * args.distanceKm * SIM_PRICE_PER_PALLET_KM_YEN;
	if (args.chilled) price *= SIM_PRICE_CHILLED_MULTIPLIER;
	if (args.priority) price *= SIM_PRICE_PRIORITY_MULTIPLIER;
	return Math.round(price / 10) * 10;
}
