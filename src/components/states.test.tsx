import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { NotFoundError } from "@/lib/api";
import { ErrorState, LoadingState } from "./states";

describe("states", () => {
	it("LoadingState has role=status", () => {
		render(() => <LoadingState />);
		expect(screen.getByRole("status")).toHaveTextContent("Loading…");
	});

	it("LoadingState shows a custom label", () => {
		render(() => <LoadingState label="Fetching trips" />);
		expect(screen.getByRole("status")).toHaveTextContent("Fetching trips");
	});

	it("ErrorState shows the message and calls reset", () => {
		const reset = vi.fn();
		render(() => (
			<ErrorState error={new NotFoundError("Trip", "T-1")} reset={reset} />
		));
		expect(screen.getByText("Something went wrong")).toBeTruthy();
		expect(screen.getByText("Trip T-1 not found")).toBeTruthy();
		fireEvent.click(screen.getByText("Try again"));
		expect(reset).toHaveBeenCalledOnce();
	});

	it("ErrorState hides the button without reset", () => {
		render(() => <ErrorState error="boom" />);
		expect(screen.queryByText("Try again")).toBeNull();
	});
});
