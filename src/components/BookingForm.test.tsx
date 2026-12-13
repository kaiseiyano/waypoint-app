import { captureArtifact, expectNoDiagnostics } from "@solidjs/diagnostics";
import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, ApiProvider } from "@/lib/api";
import { hakusanWarehouse } from "@/lib/api/fixtures";
import type { BookingInput, BookingSummary, Warehouse } from "@/lib/domain";
import { fakeApi } from "@/test/fake-api";
import { BookingForm } from "./BookingForm";

// 2026-12-12 12:00 JST
const NOW = new Date("2026-12-12T03:00:00Z");

const booked: BookingSummary = {
	id: "B-NEW",
	cargo: "Peaches",
	status: "pending",
};

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(NOW);
});
afterEach(() => {
	vi.useRealTimers();
});

function setup(
	createBooking: (input: BookingInput) => Promise<BookingSummary>,
	warehouses: Warehouse[] = [hakusanWarehouse],
) {
	const onBooked = vi.fn();
	render(() => (
		<ApiProvider api={fakeApi({ createBooking })}>
			<BookingForm warehouses={warehouses} onBooked={onBooked} />
		</ApiProvider>
	));
	flush();
	return { onBooked };
}

const label = (text: string) => screen.getByLabelText(text) as HTMLElement;
const input = (text: string, value: string) => {
	fireEvent.input(label(text), { target: { value } });
	flush();
};
const choose = (text: string, value: string) => {
	fireEvent.change(label(text), { target: { value } });
	flush();
};

function fillValid() {
	input("What are you sending?", "  Peaches, 40 boxes ");
	input("Pallets", "2.5");
	input("Length (cm)", "110");
	input("Width (cm)", "110");
	input("Height (cm)", "95");
	choose("Pick up from", "wh:WH-hakusan");
	choose("Deliver to", "place:niigata");
	input("Ready from", "2026-12-12T14:00");
	input("Deliver by", "2026-12-12T18:00");
	fireEvent.click(label("Needs a chilled truck"));
	flush();
}

const submitButton = () =>
	screen.getByRole("button", { name: /Book this load|Booking/ });

describe("BookingForm", () => {
	it("has every field by its label, and nothing the API doesn't take", () => {
		setup(async () => booked);
		for (const text of [
			"What are you sending?",
			"Pallets",
			"Length (cm)",
			"Width (cm)",
			"Height (cm)",
			"Pick up from",
			"Deliver to",
			"Ready from",
			"Deliver by",
			"Needs a chilled truck",
		])
			expect(label(text)).toBeTruthy();
		expect(screen.queryByLabelText(/priority/i)).toBeNull();
		expect(screen.queryByText(/price/i)).toBeNull();
	});

	it("offers the shipper's warehouses first, then the known places", () => {
		setup(async () => booked);
		const select = label("Pick up from") as HTMLSelectElement;
		const groups = Array.from(select.querySelectorAll("optgroup"));
		expect(groups.map((g) => g.label)).toEqual([
			"Your warehouses",
			"Other places",
		]);
		expect(
			Array.from(groups[0].querySelectorAll("option")).map((o) => [
				o.value,
				o.text,
			]),
		).toEqual([["wh:WH-hakusan", "Hakusan base (WH-hakusan)"]]);
		expect(groups[1].querySelectorAll("option")).toHaveLength(8);
		expect(select.options[0].text).toBe("Choose a place");
		expect((label("Deliver to") as HTMLSelectElement).options).toHaveLength(10);
	});

	it("links to adding a warehouse when the shipper has none", () => {
		setup(async () => booked, []);
		expect(
			screen.getByRole("link", { name: "Add a warehouse" }),
		).toHaveAttribute("href", "/shipper/warehouses/new");
		const select = label("Pick up from") as HTMLSelectElement;
		expect(
			Array.from(select.querySelectorAll("optgroup")).map((g) => g.label),
		).toEqual(["Other places"]);
	});

	it("shows no errors on first render", () => {
		setup(async () => booked);
		expect(screen.queryAllByRole("alert")).toHaveLength(0);
		expect(document.querySelector("[aria-invalid]")).toBeNull();
	});

	it("shows only the cargo error after blurring the empty cargo field, and it is not a live alert", () => {
		setup(async () => booked);
		fireEvent.blur(label("What are you sending?"));
		flush();
		// Per-field errors are not live regions: a screen reader reads them as the field's description.
		expect(screen.queryAllByRole("alert")).toHaveLength(0);
		const errors = document.querySelectorAll("[id$='-error']");
		expect(errors).toHaveLength(1);
		expect(errors[0]).toHaveTextContent("Say what you're sending.");
		expect(label("What are you sending?")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(
			label("What are you sending?").getAttribute("aria-describedby"),
		).toContain(errors[0]!.id);
	});

	it("submitting an empty form shows every error, focuses the summary, and does not call the api", () => {
		const createBooking = vi.fn(async () => booked);
		setup(createBooking);
		fireEvent.click(submitButton());
		flush();
		const messages = [
			["booking-cargo", "Say what you're sending."],
			["booking-pallets", "Enter how many pallets."],
			["booking-length", "Enter the length in cm."],
			["booking-width", "Enter the width in cm."],
			["booking-height", "Enter the height in cm."],
			["booking-pickup", "Choose where to pick up."],
			["booking-dropoff", "Choose where it's going."],
			["booking-readyAt", "Choose when it's ready."],
			["booking-deliverBy", "Choose when it must arrive."],
		] as const;
		// Each message is shown inline and again in the summary.
		for (const [, message] of messages)
			expect(screen.getAllByText(message)).toHaveLength(2);
		expect(createBooking).not.toHaveBeenCalled();

		// The summary is the one alert; it has the focus and links to each field in form order.
		const alert = screen.getByRole("alert");
		expect(alert).toHaveAccessibleName("Please fix these before booking");
		expect(document.activeElement).toBe(alert);
		const links = within(alert).getAllByRole("link");
		expect(links.map((a) => a.getAttribute("href"))).toEqual(
			messages.map(([id]) => `#${id}`),
		);
		expect(links.map((a) => a.textContent)).toEqual(messages.map(([, m]) => m));
		fireEvent.click(links[0]!);
		expect(document.activeElement).toBe(label("What are you sending?"));
	});

	it("shows no summary until a submit is tried, and updates it only on the next submit", () => {
		setup(async () => booked);
		fireEvent.blur(label("What are you sending?"));
		flush();
		expect(screen.queryByRole("alert")).toBeNull();
		fireEvent.click(submitButton());
		flush();
		const links = () => within(screen.getByRole("alert")).getAllByRole("link");
		expect(links()).toHaveLength(9);
		// Typing doesn't change the live region (no interruptions); the inline error goes.
		input("What are you sending?", "Plums");
		expect(links()).toHaveLength(9);
		expect(document.getElementById("booking-cargo-error")).toBeNull();
		// The next submit lists only what's left.
		fireEvent.click(submitButton());
		flush();
		expect(links()).toHaveLength(8);
		expect(screen.getByRole("alert")).toHaveFocus();
	});

	it("says when Deliver by is before Ready from", () => {
		setup(async () => booked);
		input("Ready from", "2026-12-12T18:00");
		input("Deliver by", "2026-12-12T14:00");
		fireEvent.blur(label("Deliver by"));
		flush();
		expect(
			document.getElementById("booking-deliverBy-error"),
		).toHaveTextContent("Deliver by must be after Ready from.");
	});

	it("keeps a half-typed pallets value when its error appears", () => {
		setup(async () => booked);
		fireEvent.blur(label("Pallets"));
		input("Pallets", "2.");
		expect(label("Pallets")).toHaveValue("2.");
		expect(label("Pallets")).toHaveAttribute("aria-invalid", "true");
		expect(document.getElementById("booking-pallets-error")).toHaveTextContent(
			"Enter a number, like 2 or 2.5.",
		);
		input("Pallets", "2.5");
		expect(label("Pallets")).not.toHaveAttribute("aria-invalid");
	});

	it("doesn't clear a date the form hasn't read yet when errors appear", () => {
		setup(async () => booked);
		// The browser holds a value the form hasn't seen (as with a half-filled date);
		// showing the field's error must not write over it.
		const ready = label("Ready from") as HTMLInputElement;
		ready.value = "2026-12-12T14:00";
		fireEvent.click(submitButton());
		flush();
		expect(ready).toHaveAttribute("aria-invalid", "true");
		expect(ready.value).toBe("2026-12-12T14:00");
	});

	it("books a valid form with the exact input and calls onBooked", async () => {
		let resolve!: (b: BookingSummary) => void;
		const createBooking = vi.fn<
			(input: BookingInput) => Promise<BookingSummary>
		>(() => new Promise((r) => (resolve = r)));
		const { onBooked } = setup(createBooking);
		fillValid();
		fireEvent.click(submitButton());
		flush();

		expect(createBooking).toHaveBeenCalledTimes(1);
		expect(createBooking).toHaveBeenCalledWith({
			cargo: "Peaches, 40 boxes",
			pallets: 2.5,
			dimensionsCm: { length: 110, width: 110, height: 95 },
			pickup: { warehouseId: "WH-hakusan" },
			dropoff: { name: "Niigata produce market", lngLat: [139.036, 37.916] },
			readyAt: "2026-12-12T05:00:00Z",
			deliverBy: "2026-12-12T09:00:00Z",
			chilled: true,
		});
		expect(screen.getByRole("button", { name: /Booking…/ })).toBeDisabled();
		expect(submitButton()).toHaveAttribute("aria-busy", "true");
		expect(label("What are you sending?")).toBeDisabled();
		expect(onBooked).not.toHaveBeenCalled();

		resolve(booked);
		await waitFor(() => expect(onBooked).toHaveBeenCalledWith(booked));
		expect(onBooked).toHaveBeenCalledTimes(1);
	});

	it("shows an ApiError's message and keeps the values", async () => {
		const createBooking = vi.fn(async () => {
			throw new ApiError("storage_error", "Could not save the booking.", {
				status: 500,
			});
		});
		const { onBooked } = setup(createBooking);
		fillValid();
		fireEvent.click(submitButton());
		expect(await screen.findByText("Could not save the booking.")).toBeTruthy();
		expect(onBooked).not.toHaveBeenCalled();
		expect(submitButton()).toBeEnabled();
		expect(label("What are you sending?")).toHaveValue("  Peaches, 40 boxes ");
		expect(label("Pallets")).toHaveValue("2.5");
		expect(label("Pick up from")).toHaveValue("wh:WH-hakusan");
		expect(label("Ready from")).toHaveValue("2026-12-12T14:00");
	});

	it("puts a 422 on the field it names until that field changes", async () => {
		const createBooking = vi.fn(async () => {
			throw new ApiError(
				"invalid_input",
				"Unknown warehouse for this shipper.",
				{
					status: 422,
					field: "/pickup/warehouseId",
				},
			);
		});
		setup(createBooking);
		fillValid();
		fireEvent.click(submitButton());
		await waitFor(() =>
			expect(document.getElementById("booking-pickup-error")).toHaveTextContent(
				"Unknown warehouse for this shipper.",
			),
		);
		expect(label("Pick up from")).toHaveAttribute("aria-invalid", "true");
		choose("Pick up from", "place:kanazawa");
		expect(document.getElementById("booking-pickup-error")).toBeNull();
		expect(label("Pick up from")).not.toHaveAttribute("aria-invalid");
	});

	it("says plainly when the account isn't recognised", async () => {
		setup(async () => {
			throw new ApiError("unauthorized", "Provide a valid bearer token.", {
				status: 401,
			});
		});
		fillValid();
		fireEvent.click(submitButton());
		expect(
			await screen.findByText(/doesn't recognise your account/),
		).toBeTruthy();
		expect(screen.queryByText(/bearer/)).toBeNull();
	});

	it("shows a generic message for any other failure and can retry", async () => {
		const createBooking = vi
			.fn()
			.mockRejectedValueOnce(new Error("socket hang up"))
			.mockResolvedValueOnce(booked);
		const { onBooked } = setup(createBooking);
		fillValid();
		fireEvent.click(submitButton());
		expect(
			await screen.findByText("Your booking wasn't saved. Please try again."),
		).toBeTruthy();
		expect(screen.queryByText(/socket hang up/)).toBeNull();
		expect(submitButton()).toBeEnabled();
		expect(label("Deliver to")).toHaveValue("place:niigata");

		fireEvent.click(submitButton());
		await waitFor(() => expect(onBooked).toHaveBeenCalledWith(booked));
		expect(
			screen.queryByText("Your booking wasn't saved. Please try again."),
		).toBeNull();
	});

	it("emits no reactivity diagnostics through a full fill and submit", async () => {
		const { artifact } = await captureArtifact(
			async () => {
				const { onBooked } = setup(async () => booked);
				fireEvent.click(submitButton());
				flush();
				fillValid();
				fireEvent.click(submitButton());
				await waitFor(() => expect(onBooked).toHaveBeenCalledTimes(1));
			},
			{ scenario: "booking form fill and submit" },
		);
		// The "Booking…" flag is optimistic (the documented pattern for a saving state), so its revert is expected.
		expectNoDiagnostics(artifact, { allow: ["OPTIMISTIC_REVERTED"] });
	});
});
