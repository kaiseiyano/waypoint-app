// Pure view-model helpers, so components hold no logic.
import type { BadgeProps } from "@/components/ui/badge";
import type {
	Booking,
	BookingStatus,
	Role,
	Trip,
	TripStatus,
	TripUpdate,
	TruckType,
} from "./domain";

/** Load as a 0..1 ratio; 0 when capacity is not positive. */
export function loadRatio(
	loadPallets: number,
	capacityPallets: number,
): number {
	return capacityPallets > 0 ? loadPallets / capacityPallets : 0;
}

export function routeLabel(trip: Pick<Trip, "origin" | "destination">): string {
	return `${trip.origin.name} → ${trip.destination.name}`;
}

/** "Hakusan Farm → Kanazawa Market". */
export function bookingRouteLabel(
	booking: Pick<Booking, "pickup" | "dropoff">,
): string {
	return `${booking.pickup.name} → ${booking.dropoff.name}`;
}

/** "1 pallet", "1.5 pallets". */
export function palletsLabel(pallets: number): string {
	return `${pallets} ${pallets === 1 ? "pallet" : "pallets"}`;
}

export function tripStatusLabel(status: TripStatus): string {
	switch (status) {
		case "en_route":
			return "En route";
		case "unmatched":
			return "No match yet";
		case "proposed":
			return "Proposed";
		case "approved":
			return "Approved";
	}
}

export function truckTypeLabel(type: TruckType): string {
	switch (type) {
		case "dry":
			return "Dry";
		case "chilled":
			return "Chilled";
	}
}

export function tripStatusBadgeVariant(
	status: TripStatus,
): NonNullable<BadgeProps["variant"]> {
	switch (status) {
		case "en_route":
			return "secondary";
		case "unmatched":
			return "outline";
		case "proposed":
			return "proposed";
		case "approved":
			return "approved";
	}
}

export function bookingStatusLabel(status: BookingStatus): string {
	switch (status) {
		case "open":
			return "Finding a truck";
		case "matched":
			return "Truck proposed";
		case "confirmed":
			return "Confirmed";
	}
}

export function bookingStatusBadgeVariant(
	status: BookingStatus,
): NonNullable<BadgeProps["variant"]> {
	switch (status) {
		case "open":
			return "outline";
		case "matched":
			return "proposed";
		case "confirmed":
			return "approved";
	}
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

/**
 * A `tel:` href from a phone number as people write it ("076-000-0000", "+81 76 000 0000").
 * Keeps digits and a leading "+"; returns undefined when no digits are left.
 */
export function telHref(phone: string): string | undefined {
	const trimmed = phone.trim();
	const digits = trimmed.replace(/\D/g, "");
	if (!digits) return undefined;
	return `tel:${trimmed.startsWith("+") ? "+" : ""}${digits}`;
}

/** "2 stops added by matching". Switches on `kind` so a new kind must be handled here. */
export function tripUpdateTitle(update: TripUpdate): string {
	switch (update.kind) {
		case "stops_added": {
			const n = update.stops.length;
			return `${n} ${n === 1 ? "stop" : "stops"} added by matching`;
		}
		default: {
			const unreachable: never = update.kind;
			return unreachable;
		}
	}
}

/** "+28 min". */
export function addedMinutesLabel(minutes: number): string {
	return `+${minutes} min`;
}
