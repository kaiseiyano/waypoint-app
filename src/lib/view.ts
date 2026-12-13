// Pure view-model helpers, so components hold no logic.
import type { BadgeProps } from "@/components/ui/badge";
import type { Role, Trip, TripStatus, TruckType } from "./domain";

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

/** Display words for a role: "a shipper", "for drivers". */
export const roleLabel: Record<Role, { singular: string; plural: string }> = {
	shipper: { singular: "shipper", plural: "shippers" },
	driver: { singular: "driver", plural: "drivers" },
};
