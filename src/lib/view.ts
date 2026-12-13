// Pure view-model helpers, so components hold no logic.
import type { BadgeProps } from "@/components/ui/badge";
import { isApiError } from "./api/errors";
import type {
	BookingStatus,
	DeliveryMethod,
	Dimensions,
	Place,
	Role,
	TruckType,
} from "./domain";

type BadgeVariant = NonNullable<BadgeProps["variant"]>;

/** Load as a 0..1 ratio; 0 when capacity is not positive. */
export function loadRatio(
	loadPallets: number,
	capacityPallets: number,
): number {
	return capacityPallets > 0 ? loadPallets / capacityPallets : 0;
}

/** "Kanazawa depot → Niigata market". */
export function routeLabel(trip: {
	origin: Pick<Place, "name">;
	destination: Pick<Place, "name">;
}): string {
	return `${trip.origin.name} → ${trip.destination.name}`;
}

/** "1 pallet", "1.5 pallets". */
export function palletsLabel(pallets: number): string {
	return `${pallets} ${pallets === 1 ? "pallet" : "pallets"}`;
}

/** "110 × 110 × 95 cm" (length × width × height). */
export function dimensionsLabel(d: Dimensions): string {
	return `${d.length} × ${d.width} × ${d.height} cm`;
}

export function truckTypeLabel(type: TruckType): string {
	switch (type) {
		case "dry":
			return "Dry";
		case "chilled":
			return "Chilled";
	}
}

export function bookingStatusLabel(status: BookingStatus): string {
	switch (status) {
		case "pending":
			return "Planning";
		case "scheduled":
			return "Scheduled";
		case "unassigned":
			return "No truck yet";
	}
}

export function bookingStatusBadgeVariant(status: BookingStatus): BadgeVariant {
	switch (status) {
		case "pending":
			return "outline";
		case "scheduled":
			return "approved";
		case "unassigned":
			return "proposed";
	}
}

export function deliveryMethodLabel(method: DeliveryMethod): string {
	switch (method) {
		case "conventional":
			return "Direct";
		case "waypoint":
			return "Waypoint";
	}
}

/** One plain sentence on what the method means, for a description under the badge. */
export function deliveryMethodDescription(method: DeliveryMethod): string {
	switch (method) {
		case "conventional":
			return "Straight from pick-up to delivery.";
		case "waypoint":
			return "Shares a truck that loads or unloads other cargo on the way.";
	}
}

/** Waypoint gets the blue the map uses for waypoint stops; direct stays neutral. */
export function deliveryMethodBadgeVariant(
	method: DeliveryMethod,
): BadgeVariant {
	return method === "waypoint" ? "added" : "secondary";
}

/**
 * What to tell the user about a failed API call. A 401 or 403 means the backend doesn't
 * know this account (or not in this role); any other ApiError carries a plain message.
 */
export function apiErrorMessage(err: unknown, fallback: string): string {
	if (!isApiError(err)) return fallback;
	if (err.status === 401)
		return "Waypoint doesn't recognise your account yet. Ask the Waypoint team to set it up.";
	if (err.status === 403) return "Your account's role can't do this.";
	return err.message || fallback;
}

/** Display words for a role: "a shipper", "for drivers". */
export const roleLabel: Record<Role, { singular: string; plural: string }> = {
	shipper: { singular: "shipper", plural: "shippers" },
	driver: { singular: "driver", plural: "drivers" },
};

/**
 * Up to two letters for an avatar: the first letters of the first two words
 * ("Rui Nabeshima" -> "RN", "Rui" -> "R"), or "?" for an empty name.
 */
export function initials(name: string): string {
	const words = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
	if (words.length === 0) return "?";
	return words.map((w) => Array.from(w)[0]?.toUpperCase() ?? "").join("");
}

/** A role's name as a title: "Shipper", "Driver". */
export function roleTitle(role: Role): string {
	const word = roleLabel[role].singular;
	return word.charAt(0).toUpperCase() + word.slice(1);
}
