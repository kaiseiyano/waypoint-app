import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { hakusanWarehouse } from "@/lib/api/fixtures";
import type { Warehouse, WarehouseId, WarehouseInput } from "@/lib/domain";
import { WarehouseForm } from "./WarehouseForm";

function setup(
	initial: Warehouse | null,
	onSave: (
		id: WarehouseId,
		input: WarehouseInput,
	) => Promise<unknown> = async () => "created",
	existingIds: WarehouseId[] = ["WH-hakusan"],
) {
	const save = vi.fn(onSave);
	const onSaved = vi.fn();
	render(() => (
		<WarehouseForm
			initial={initial}
			existingIds={existingIds}
			onSave={save}
			onSaved={onSaved}
		/>
	));
	flush();
	return { save, onSaved };
}

const field = (label: string) =>
	screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string) => {
	fireEvent.input(field(label), { target: { value } });
	flush();
};
const choose = (label: string, value: string) => {
	fireEvent.change(field(label), { target: { value } });
	flush();
};
const submit = (name: string) => {
	fireEvent.click(screen.getByRole("button", { name }));
	flush();
};

describe("WarehouseForm: adding", () => {
	it("starts empty, with one free-space row and an editable code", () => {
		setup(null);
		expect(field("Code")).toHaveValue("");
		expect(field("Code")).not.toHaveAttribute("readonly");
		expect(screen.getAllByLabelText("From")).toHaveLength(1);
		expect(screen.getByRole("button", { name: "Add warehouse" })).toBeTruthy();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("lists every problem on an empty submit, ignoring the blank free-space row", () => {
		const { save } = setup(null);
		submit("Add warehouse");
		const alert = screen.getByRole("alert");
		expect(alert).toHaveAccessibleName("Please fix these before saving");
		expect(
			within(alert)
				.getAllByRole("link")
				.map((a) => a.getAttribute("href")),
		).toEqual([
			"#warehouse-id",
			"#warehouse-name",
			"#warehouse-place",
			"#warehouse-capacity",
		]);
		expect(save).not.toHaveBeenCalled();
	});

	it("names the warehouse after the chosen place, but keeps a typed name", () => {
		setup(null);
		choose("Location", "uozu");
		expect(field("Name")).toHaveValue("Uozu");
		type("Name", "Uozu cold store");
		choose("Location", "toyama");
		expect(field("Name")).toHaveValue("Uozu cold store");
	});

	it("saves a new warehouse with its free space in UTC", async () => {
		const { save, onSaved } = setup(null);
		type("Code", "WH-uozu");
		choose("Location", "uozu");
		type("Capacity in pallets", "30");
		type("From", "2026-12-12T13:00");
		type("Until", "2026-12-12T18:00");
		type("Free pallets", "7.5");
		submit("Add warehouse");
		expect(save).toHaveBeenCalledWith("WH-uozu", {
			place: { name: "Uozu", lngLat: [137.409, 36.827] },
			capacityPallets: 30,
			vacancies: [
				{
					startsAt: "2026-12-12T04:00:00Z",
					endsAt: "2026-12-12T09:00:00Z",
					availablePallets: 7.5,
				},
			],
		});
		await waitFor(() => expect(onSaved).toHaveBeenCalledWith("WH-uozu"));
	});

	it("won't take a code the shipper already has", () => {
		const { save } = setup(null);
		type("Code", "WH-hakusan");
		submit("Add warehouse");
		expect(
			screen.getAllByText("You already have a warehouse with this code."),
		).toHaveLength(2);
		expect(save).not.toHaveBeenCalled();
	});

	it("checks free pallets against the capacity", () => {
		setup(null);
		type("Capacity in pallets", "10");
		type("From", "2026-12-12T13:00");
		type("Until", "2026-12-12T18:00");
		type("Free pallets", "11");
		submit("Add warehouse");
		expect(field("Free pallets")).toHaveAttribute("aria-invalid", "true");
		expect(screen.getByRole("alert")).toHaveTextContent(/^.*Free space 1: /);
	});
});

describe("WarehouseForm: editing", () => {
	it("prefills the warehouse, with its code fixed", () => {
		setup(hakusanWarehouse);
		expect(field("Code")).toHaveValue("WH-hakusan");
		expect(field("Code")).toHaveAttribute("readonly");
		expect(field("Name")).toHaveValue("Hakusan base");
		// The stored point is the known Hakusan place, so the list shows it.
		expect(field("Location")).toHaveValue("hakusan");
		expect(field("Capacity in pallets")).toHaveValue("80");
		expect(field("From")).toHaveValue("2026-12-12T13:00");
		expect(field("Until")).toHaveValue("2026-12-12T18:00");
		expect(field("Free pallets")).toHaveValue("12.5");
		expect(screen.getByRole("button", { name: "Save changes" })).toBeTruthy();
	});

	it("saves the warehouse back unchanged, its own place name included", () => {
		const { save } = setup(hakusanWarehouse);
		submit("Save changes");
		const { warehouseId, ...input } = hakusanWarehouse;
		expect(save).toHaveBeenCalledWith(warehouseId, input);
	});

	it("keeps a place that isn't on the list as the current choice", () => {
		const elsewhere: Warehouse = {
			...hakusanWarehouse,
			place: { name: "Farm road shed", lngLat: [137.5, 36.9] },
		};
		const { save } = setup(elsewhere);
		const location = field("Location") as unknown as HTMLSelectElement;
		expect(location.selectedOptions[0].textContent).toBe(
			"Current: Farm road shed",
		);
		submit("Save changes");
		expect(save).toHaveBeenCalledWith(
			"WH-hakusan",
			expect.objectContaining({ place: elsewhere.place }),
		);
	});

	it("removes free space", () => {
		const { save } = setup(hakusanWarehouse);
		fireEvent.click(
			screen.getByRole("button", { name: "Remove free space 1" }),
		);
		flush();
		submit("Save changes");
		expect(save).toHaveBeenCalledWith(
			"WH-hakusan",
			expect.objectContaining({ vacancies: [] }),
		);
	});

	it("shows the API's message on failure", async () => {
		const { onSaved } = setup(hakusanWarehouse, async () => {
			throw new ApiError(
				"invalid_input",
				"Check warehouse capacity and free pallet counts.",
				{ status: 422 },
			);
		});
		submit("Save changes");
		expect(
			await screen.findByText(
				"Check warehouse capacity and free pallet counts.",
			),
		).toBeTruthy();
		expect(onSaved).not.toHaveBeenCalled();
	});
});
