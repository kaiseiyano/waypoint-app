import { render, screen, within } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import type { Booking } from "@/lib/domain";
import { BookingList } from "./BookingList";

const booking: Booking = {
	id: "B-0001",
	shipperId: "S-01",
	shipperName: "Hakusan Peach Growers Cooperative",
	cargo: "Peaches, 40 boxes",
	pallets: 1.5,
	pickup: { id: "P-1", name: "Hakusan Farm", lngLat: [136.6, 36.5] },
	dropoff: { id: "P-2", name: "Kanazawa Market", lngLat: [136.65, 36.56] },
	readyAt: "2026-12-12T05:00:00Z", // 14:00 JST
	deliverBy: "2026-12-12T09:00:00Z", // 18:00 JST
	chilled: false,
	priority: false,
	priceYen: 4200,
	status: "open",
};

function show(bookings: Booking[]) {
	render(() => <BookingList bookings={bookings} />);
	flush();
}

describe("BookingList", () => {
	it("shows every value of a booking", () => {
		show([booking]);
		const row = screen.getByRole("listitem");
		expect(
			within(row).getByRole("heading", { name: "Peaches, 40 boxes" }),
		).toBeTruthy();
		expect(within(row).getByText("Finding a truck")).toBeTruthy();
		expect(within(row).getByText("B-0001")).toBeTruthy();
		expect(
			within(row).getByText("Hakusan Farm → Kanazawa Market"),
		).toBeTruthy();
		const ready = within(row).getByText("12/12 14:00");
		expect(ready.tagName).toBe("TIME");
		expect(ready.getAttribute("datetime")).toBe(booking.readyAt);
		const due = within(row).getByText("12/12 18:00");
		expect(due.getAttribute("datetime")).toBe(booking.deliverBy);
		expect(within(row).getByText("Ready from")).toBeTruthy();
		expect(within(row).getByText("Deliver by")).toBeTruthy();
		expect(within(row).getByText("1.5 pallets")).toBeTruthy();
		expect(within(row).getByText("¥4,200")).toBeTruthy();
	});

	it("says '1 pallet' for one and 'pallets' otherwise", () => {
		show([
			{ ...booking, id: "B-1", pallets: 1 },
			{ ...booking, id: "B-2", pallets: 2 },
		]);
		expect(screen.getByText("1 pallet")).toBeTruthy();
		expect(screen.getByText("2 pallets")).toBeTruthy();
	});

	it("shows the Chilled and Medical priority badges only when true", () => {
		show([booking]);
		expect(screen.queryByText("Chilled")).toBeNull();
		expect(screen.queryByText("Medical priority")).toBeNull();
	});

	it("shows each badge when its flag is set", () => {
		show([{ ...booking, chilled: true, priority: true }]);
		expect(screen.getByText("Chilled")).toBeTruthy();
		expect(screen.getByText("Medical priority")).toBeTruthy();
	});

	it("shows an empty state, without a second Book a load link", () => {
		show([]);
		expect(screen.getByText("No bookings yet.")).toBeTruthy();
		expect(screen.queryByRole("list")).toBeNull();
		expect(screen.queryByRole("link", { name: "Book a load" })).toBeNull();
	});
});
