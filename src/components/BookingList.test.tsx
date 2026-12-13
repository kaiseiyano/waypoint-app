import { render, screen, within } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import type { BookingSummary } from "@/lib/domain";
import { BookingList, BookingStatusBadge } from "./BookingList";

const bookings: BookingSummary[] = [
	{ id: "B-0467", cargo: "Peaches", status: "scheduled" },
	{ id: "B-0468", cargo: "Pears", status: "pending" },
	{ id: "B-0317", cargo: "Apples", status: "unassigned" },
];

function show(list: BookingSummary[]) {
	render(() => <BookingList bookings={list} />);
	flush();
}

describe("BookingList", () => {
	it("shows each booking in the API's order, linking to its details", () => {
		show(bookings);
		const rows = screen.getAllByRole("listitem");
		expect(rows).toHaveLength(3);
		expect(rows.map((r) => within(r).getByRole("heading").textContent)).toEqual(
			["Peaches", "Pears", "Apples"],
		);
		const link = within(rows[0]).getByRole("link");
		expect(link).toHaveAttribute("href", "/shipper/bookings/B-0467");
		expect(link).toHaveTextContent("B-0467");
		expect(link).toHaveTextContent("Details");
	});

	it("labels each status in words", () => {
		show(bookings);
		const rows = screen.getAllByRole("listitem");
		expect(within(rows[0]).getByText("Scheduled")).toBeTruthy();
		expect(within(rows[1]).getByText("Planning")).toBeTruthy();
		expect(within(rows[2]).getByText("No truck yet")).toBeTruthy();
	});

	it("shows an empty state, without a second Book a load link", () => {
		show([]);
		expect(screen.getByText("No bookings yet.")).toBeTruthy();
		expect(screen.queryByRole("list")).toBeNull();
		expect(screen.queryByRole("link", { name: "Book a load" })).toBeNull();
	});
});

describe("BookingStatusBadge", () => {
	it("gives each status its own icon shape as well as its words", () => {
		const shapes = (["pending", "scheduled", "unassigned"] as const).map(
			(status) => {
				const { container, unmount } = render(() => (
					<BookingStatusBadge status={status} />
				));
				const svg = container.querySelector("svg");
				expect(svg).toHaveAttribute("aria-hidden", "true");
				const html = svg!.innerHTML;
				unmount();
				return html;
			},
		);
		expect(new Set(shapes).size).toBe(3);
	});
});
