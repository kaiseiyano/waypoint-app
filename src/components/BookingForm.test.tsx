import { captureArtifact, expectNoDiagnostics } from "@solidjs/diagnostics";
import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, ApiProvider, type WaypointApi } from "@/lib/api";
import type { Booking, BookingInput, Place } from "@/lib/domain";
import { BookingForm } from "./BookingForm";

// 2026-12-12 12:00 JST
const NOW = new Date("2026-12-12T03:00:00Z");

const places: Place[] = [
	{ id: "P-1", name: "Hakusan Farm", lngLat: [136.6, 36.5] },
	{ id: "P-2", name: "Kanazawa Market", lngLat: [136.65, 36.56] },
	{ id: "P-3", name: "Toyama Depot", lngLat: [137.2, 36.7] },
];

const booked = { id: "B-NEW", priceYen: 4200 } as unknown as Booking;

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(NOW);
});
afterEach(() => {
	vi.useRealTimers();
});

function setup(
	createBooking: (id: string, input: BookingInput) => Promise<Booking>,
) {
	const api: WaypointApi = {
		listTrips: async () => [],
		getTrip: async () => {
			throw new Error("unused");
		},
		getCurrentTrip: async () => null,
		listStops: async () => [],
		listPlaces: async () => places,
		listBookings: async () => [],
		createBooking,
	};
	const onBooked = vi.fn();
	render(() => (
		<ApiProvider api={api}>
			<BookingForm shipperId="S-01" places={places} onBooked={onBooked} />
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
	choose("Pick up from", "P-1");
	choose("Deliver to", "P-2");
	input("Ready from", "2026-12-12T14:00");
	input("Deliver by", "2026-12-12T18:00");
	fireEvent.click(label("Needs a chilled truck"));
	flush();
}

const submitButton = () =>
	screen.getByRole("button", { name: /Book this load|Booking/ });

describe("BookingForm", () => {
	it("has every field by its label, with the places in the given order", () => {
		setup(async () => booked);
		for (const text of [
			"What are you sending?",
			"Pallets",
			"Pick up from",
			"Deliver to",
			"Ready from",
			"Deliver by",
			"Needs a chilled truck",
			"Medical priority",
		])
			expect(label(text)).toBeTruthy();
		const options = Array.from(
			(label("Pick up from") as HTMLSelectElement).options,
		).map((o) => [o.value, o.text]);
		expect(options).toEqual([
			["", "Choose a place"],
			["P-1", "Hakusan Farm"],
			["P-2", "Kanazawa Market"],
			["P-3", "Toyama Depot"],
		]);
		expect((label("Deliver to") as HTMLSelectElement).options.length).toBe(4);
	});

	it("shows no errors on first render", () => {
		setup(async () => booked);
		expect(screen.queryAllByRole("alert")).toHaveLength(0);
		expect(document.querySelector("[aria-invalid]")).toBeNull();
	});

	it("shows only the cargo error after blurring the empty cargo field", () => {
		setup(async () => booked);
		fireEvent.blur(label("What are you sending?"));
		flush();
		const alerts = screen.getAllByRole("alert");
		expect(alerts).toHaveLength(1);
		expect(alerts[0]).toHaveTextContent("Say what you're sending.");
		expect(label("What are you sending?")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(
			label("What are you sending?").getAttribute("aria-describedby"),
		).toContain(alerts[0]!.id);
	});

	it("submitting an empty form shows every error, focuses cargo, and does not call the api", () => {
		const createBooking = vi.fn(async () => booked);
		setup(createBooking);
		fireEvent.click(submitButton());
		flush();
		for (const message of [
			"Say what you're sending.",
			"Enter how many pallets.",
			"Choose where to pick up.",
			"Choose where it's going.",
			"Choose when it's ready.",
			"Choose when it must arrive.",
		])
			expect(screen.getByText(message)).toBeTruthy();
		expect(document.activeElement).toBe(label("What are you sending?"));
		expect(createBooking).not.toHaveBeenCalled();
	});

	it("says when Deliver by is before Ready from", () => {
		setup(async () => booked);
		input("Ready from", "2026-12-12T18:00");
		input("Deliver by", "2026-12-12T14:00");
		fireEvent.blur(label("Deliver by"));
		flush();
		expect(
			screen.getByText("Deliver by must be after Ready from."),
		).toBeTruthy();
	});

	it("keeps a half-typed pallets value when its error appears", () => {
		setup(async () => booked);
		fireEvent.blur(label("Pallets"));
		input("Pallets", "2.");
		expect(label("Pallets")).toHaveValue("2.");
		expect(label("Pallets")).toHaveAttribute("aria-invalid", "true");
		expect(screen.getByText("Enter a number, like 2 or 2.5.")).toBeTruthy();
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
		let resolve!: (b: Booking) => void;
		const createBooking = vi.fn(
			() => new Promise<Booking>((r) => (resolve = r)),
		);
		const { onBooked } = setup(createBooking);
		fillValid();
		fireEvent.click(label("Medical priority"));
		flush();
		fireEvent.click(submitButton());
		flush();

		expect(createBooking).toHaveBeenCalledTimes(1);
		expect(createBooking).toHaveBeenCalledWith("S-01", {
			cargo: "Peaches, 40 boxes",
			pallets: 2.5,
			pickupId: "P-1",
			dropoffId: "P-2",
			readyAt: "2026-12-12T05:00:00Z",
			deliverBy: "2026-12-12T09:00:00Z",
			chilled: true,
			priority: true,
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
			throw new ApiError("unknown_place", "That place isn't on our list.");
		});
		const { onBooked } = setup(createBooking);
		fillValid();
		fireEvent.click(submitButton());
		expect(
			await screen.findByText("That place isn't on our list."),
		).toBeTruthy();
		expect(onBooked).not.toHaveBeenCalled();
		expect(submitButton()).toBeEnabled();
		expect(label("What are you sending?")).toHaveValue("  Peaches, 40 boxes ");
		expect(label("Pallets")).toHaveValue("2.5");
		expect(label("Pick up from")).toHaveValue("P-1");
		expect(label("Ready from")).toHaveValue("2026-12-12T14:00");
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
		expect(label("Deliver to")).toHaveValue("P-2");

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
