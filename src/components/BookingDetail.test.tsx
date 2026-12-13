import { render, screen, within } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import {
	defaultFixtures,
	hakusanWarehouse,
	peachesBooking,
} from "@/lib/api/fixtures";
import type { Booking, Warehouse } from "@/lib/domain";
import { BookingDetail } from "./BookingDetail";

function show(booking: Booking, warehouses: Warehouse[] = [hakusanWarehouse]) {
	render(() => <BookingDetail booking={booking} warehouses={warehouses} />);
	flush();
	return {
		status: screen.getByRole("region", { name: "Status" }),
		load: screen.getByRole("region", { name: "The load" }),
	};
}

const apples = defaultFixtures.bookings.find(
	(r) => r.booking.id === "B-0317",
)!.booking;

describe("BookingDetail", () => {
	it("shows a scheduled booking's method and planned times in JST", () => {
		const { status } = show(peachesBooking);
		expect(within(status).getByText("Scheduled")).toBeTruthy();
		expect(within(status).getByText("Waypoint")).toBeTruthy();
		const pickup = within(status).getByText("12/12 15:55");
		expect(pickup.tagName).toBe("TIME");
		expect(pickup).toHaveAttribute("datetime", "2026-12-12T06:55:00Z");
		expect(within(status).getByText("Planned pick-up")).toBeTruthy();
		expect(within(status).getByText("12/12 19:50")).toBeTruthy();
	});

	it("shows the load as booked, naming a warehouse end by its place", () => {
		const { load } = show(peachesBooking);
		const value = (label: string) =>
			within(load).getByText(label).nextElementSibling?.textContent;
		expect(value("Pick up from")).toBe("Hakusan base");
		expect(value("Deliver to")).toBe("Niigata market");
		expect(value("Ready from")).toBe("12/12 14:00");
		expect(value("Deliver by")).toBe("12/12 21:00");
		expect(value("Pallets")).toBe("1 pallet");
		expect(value("Size")).toBe("110 × 110 × 95 cm");
		expect(value("Chilled truck")).toBe("Not needed");
	});

	it("names a warehouse it can't find by its code", () => {
		const { load } = show(peachesBooking, []);
		expect(load).toHaveTextContent("WH-hakusan");
	});

	it("says why an unassigned booking has no truck", () => {
		const { status, load } = show(apples);
		expect(within(status).getByText("No truck yet")).toBeTruthy();
		if (apples.status === "unassigned")
			expect(status).toHaveTextContent(apples.reason);
		expect(status).toHaveTextContent("Waypoint tries again");
		expect(load).toHaveTextContent("Needed");
	});

	it("shows a pending booking as planning, in a status region", () => {
		const { status } = show({
			id: "B-0468",
			load: peachesBooking.load,
			status: "pending",
		});
		expect(within(status).getByText("Planning")).toBeTruthy();
		expect(within(status).getByRole("status")).toHaveTextContent(
			"Planning. This page updates by itself.",
		);
		expect(within(status).queryByText("Planned pick-up")).toBeNull();
	});
});
