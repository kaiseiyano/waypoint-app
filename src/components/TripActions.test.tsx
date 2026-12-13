import { flush } from "solid-js";
import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { defaultFixtures } from "@/lib/api/fixtures";
import type { Trip } from "@/lib/domain";
import { TripActions } from "./TripActions";

const base = defaultFixtures.trips.find((t) => t.id === "T-112") as Trip;
const enRoute: Trip = {
	...base,
	status: "en_route",
	startedAt: "2026-12-12T06:02:00Z", // 15:02 JST
};

describe("TripActions", () => {
	it("starts the trip and shows Starting… while pending", async () => {
		let resolve!: () => void;
		const onStart = vi.fn(() => new Promise<void>((r) => (resolve = r)));
		render(() => <TripActions trip={base} onStart={onStart} />);
		fireEvent.click(screen.getByRole("button", { name: "Start trip" }));
		flush();
		expect(onStart).toHaveBeenCalledWith("T-112");
		const busy = await screen.findByRole("button", { name: "Starting…" });
		expect(busy).toBeDisabled();
		resolve();
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Start trip" })).toBeEnabled(),
		);
	});

	it("shows the error message and lets the driver try again", async () => {
		const onStart = vi
			.fn<(id: string) => Promise<unknown>>()
			.mockRejectedValueOnce(
				new ApiError("trip_already_started", "This trip has already started."),
			)
			.mockResolvedValue(undefined);
		render(() => <TripActions trip={base} onStart={onStart} />);
		fireEvent.click(screen.getByRole("button", { name: "Start trip" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"This trip has already started.",
		);
		const button = screen.getByRole("button", { name: "Start trip" });
		expect(button).toBeEnabled();
		fireEvent.click(button);
		await waitFor(() => expect(onStart).toHaveBeenCalledTimes(2));
		await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
	});

	it("uses a generic message for other errors", async () => {
		const onStart = vi.fn().mockRejectedValue(new Error("boom"));
		render(() => <TripActions trip={base} onStart={onStart} />);
		fireEvent.click(screen.getByRole("button", { name: "Start trip" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"The trip didn't start. Please try again.",
		);
	});

	it("shows when an en route trip started, with no button", () => {
		render(() => <TripActions trip={enRoute} onStart={vi.fn()} />);
		expect(screen.queryByRole("button")).toBeNull();
		expect(screen.getByText(/En route since/)).toHaveTextContent(
			"En route since 15:02",
		);
		expect(document.querySelector("time")?.getAttribute("datetime")).toBe(
			"2026-12-12T06:02:00Z",
		);
	});

	it("says just En route without a start time", () => {
		render(() => (
			<TripActions
				trip={{ ...enRoute, startedAt: undefined }}
				onStart={vi.fn()}
			/>
		));
		expect(screen.getByText("En route")).toBeTruthy();
	});

	it("links Call dispatch to the dispatch phone, in both states", () => {
		const { unmount } = render(() => (
			<TripActions trip={base} onStart={vi.fn()} />
		));
		expect(screen.getByRole("link", { name: "Call dispatch" })).toHaveAttribute(
			"href",
			"tel:0760000000",
		);
		unmount();
		render(() => <TripActions trip={enRoute} onStart={vi.fn()} />);
		expect(screen.getByRole("link", { name: "Call dispatch" })).toHaveAttribute(
			"href",
			"tel:0760000000",
		);
	});

	it("hides Call dispatch without a phone", () => {
		render(() => (
			<TripActions
				trip={{ ...base, dispatchPhone: undefined }}
				onStart={vi.fn()}
			/>
		));
		expect(screen.queryByRole("link", { name: "Call dispatch" })).toBeNull();
	});
});
