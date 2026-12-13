import { render, screen, within } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { hakusanWarehouse } from "@/lib/api/fixtures";
import type { Warehouse } from "@/lib/domain";
import { WarehouseList } from "./WarehouseList";

function show(warehouses: Warehouse[]) {
	render(() => <WarehouseList warehouses={warehouses} />);
	flush();
}

describe("WarehouseList", () => {
	it("shows each warehouse with its code, capacity, free space and an edit link", () => {
		show([hakusanWarehouse]);
		const card = screen.getAllByRole("listitem")[0]!;
		expect(
			within(card).getByRole("heading", { name: "Hakusan base" }),
		).toBeTruthy();
		expect(card).toHaveTextContent("WH-hakusan · holds 80 pallets");
		const times = card.querySelectorAll("time");
		expect(Array.from(times).map((t) => t.textContent)).toEqual([
			"12/12 13:00",
			"12/12 18:00",
		]);
		expect(card).toHaveTextContent("12.5 pallets free");
		expect(
			within(card).getByRole("link", { name: "Edit Hakusan base" }),
		).toHaveAttribute("href", "/shipper/warehouses/WH-hakusan");
	});

	it("says when a warehouse lists no free space", () => {
		show([{ ...hakusanWarehouse, vacancies: [] }]);
		expect(screen.getByText("No free space listed.")).toBeTruthy();
	});

	it("shows an empty state", () => {
		show([]);
		expect(screen.getByText("No warehouses yet.")).toBeTruthy();
		expect(screen.queryByRole("list")).toBeNull();
	});
});
