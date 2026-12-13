import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { demoDriver } from "@/lib/api/fixtures";
import type { Driver } from "@/lib/domain";
import { DriverForm } from "./DriverForm";

// 2026-12-12 12:00 JST, before the demo driver's 14:30–21:30 shift.
const NOW = new Date("2026-12-12T03:00:00Z");

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(NOW);
});
afterEach(() => {
	vi.useRealTimers();
});

function setup(
	initial: Driver | null,
	onSave: (d: Driver) => Promise<unknown> = async () => "created",
) {
	const save = vi.fn(onSave);
	const onSaved = vi.fn();
	render(() => (
		<DriverForm initial={initial} onSave={save} onSaved={onSaved} />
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
const submit = () => {
	fireEvent.click(
		screen.getByRole("button", { name: "Save truck and shifts" }),
	);
	flush();
};

describe("DriverForm", () => {
	it("starts a new driver with one empty shift and no errors", () => {
		setup(null);
		expect(screen.getByRole("radiogroup", { name: "Truck type" })).toBeTruthy();
		expect(field("Capacity in pallets")).toHaveValue("");
		expect(screen.getAllByText(/^Shift \d$/)).toHaveLength(1);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("lists every problem on an empty submit, and saves nothing", () => {
		const { save } = setup(null);
		submit();
		const alert = screen.getByRole("alert");
		expect(alert).toHaveAccessibleName("Please fix these before saving");
		expect(
			within(alert)
				.getAllByRole("link")
				.map((a) => [a.getAttribute("href"), a.textContent]),
		).toEqual([
			["#driver-truckType", "Choose your truck type."],
			["#driver-capacityPallets", "Enter how many pallets your truck carries."],
		]);
		expect(document.activeElement).toBe(alert);
		expect(save).not.toHaveBeenCalled();
	});

	it("saves a new truck and shift, in UTC, without a location", async () => {
		const { save, onSaved } = setup(null);
		fireEvent.click(screen.getByRole("radio", { name: /Chilled/ }));
		type("Capacity in pallets", "12.5");
		type("Starts", "2026-12-12T13:00");
		type("Ends", "2026-12-12T21:00");
		fireEvent.change(field("Starts from"), { target: { value: "toyama" } });
		flush();
		submit();
		expect(save).toHaveBeenCalledWith({
			truckType: "chilled",
			capacityPallets: 12.5,
			availability: [
				{
					startsAt: "2026-12-12T04:00:00Z",
					endsAt: "2026-12-12T12:00:00Z",
					startPlace: { name: "Toyama city", lngLat: [137.211, 36.695] },
				},
			],
		});
		await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
	});

	it("shows a shift's problems on that shift", () => {
		setup(null);
		type("Starts", "2026-12-12T21:00");
		type("Ends", "2026-12-12T13:00");
		submit();
		const alert = screen.getByRole("alert");
		expect(alert).toHaveTextContent("Shift 1: End must be after start.");
		expect(alert).toHaveTextContent("Shift 1: Choose where the shift starts.");
		expect(field("Ends")).toHaveAttribute("aria-invalid", "true");
		expect(field("Starts from")).toHaveAttribute("aria-invalid", "true");
	});

	it("prefills the saved truck and shift", () => {
		setup(demoDriver);
		expect(screen.getByRole("radio", { name: /Dry/ })).toBeChecked();
		expect(field("Capacity in pallets")).toHaveValue("16");
		expect(field("Starts")).toHaveValue("2026-12-12T14:30");
		expect(field("Ends")).toHaveValue("2026-12-12T21:30");
		expect(field("Starts from")).toHaveValue("kanazawa");
	});

	it("saves the saved details back unchanged, dropping the location", async () => {
		const { save } = setup(demoDriver);
		submit();
		const { location: _location, ...withoutLocation } = demoDriver;
		expect(save).toHaveBeenCalledWith(withoutLocation);
	});

	it("removes a shift, and says saving with none clears availability", () => {
		const { save } = setup(demoDriver);
		fireEvent.click(screen.getByRole("button", { name: "Remove shift 1" }));
		flush();
		expect(
			screen.getByText("No shifts. Saving like this clears your availability."),
		).toBeTruthy();
		submit();
		expect(save).toHaveBeenCalledWith(
			expect.objectContaining({ availability: [] }),
		);
	});

	it("adds a shift row", () => {
		setup(demoDriver);
		fireEvent.click(screen.getByRole("button", { name: "Add a shift" }));
		flush();
		expect(screen.getAllByLabelText("Starts")).toHaveLength(2);
	});

	it("shows the API's message on failure and stays on the form", async () => {
		const { onSaved } = setup(demoDriver, async () => {
			throw new ApiError("invalid_input", "Time windows must not overlap.", {
				status: 422,
			});
		});
		submit();
		expect(
			await screen.findByText("Time windows must not overlap."),
		).toBeTruthy();
		expect(onSaved).not.toHaveBeenCalled();
		expect(
			screen.getByRole("button", { name: "Save truck and shifts" }),
		).toBeEnabled();
	});
});
