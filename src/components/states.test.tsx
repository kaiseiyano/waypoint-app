import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { ApiError, NotFoundError } from "@/lib/api";
import { EmptyState, ErrorState, LoadingState } from "./states";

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
			<ErrorState error={new NotFoundError("Booking", "B-1")} reset={reset} />
		));
		expect(screen.getByText("Something went wrong")).toBeTruthy();
		expect(screen.getByText("Booking B-1 not found.")).toBeTruthy();
		fireEvent.click(screen.getByText("Try again"));
		expect(reset).toHaveBeenCalledOnce();
	});

	it("ErrorState puts an access error in plain words", () => {
		render(() => (
			<ErrorState
				error={
					new ApiError("forbidden", "Driver account required.", { status: 403 })
				}
			/>
		));
		expect(screen.getByText("Your account's role can't do this.")).toBeTruthy();
		expect(screen.queryByText("Driver account required.")).toBeNull();
	});

	it("ErrorState hides the button without reset", () => {
		render(() => <ErrorState error="boom" />);
		expect(screen.queryByText("Try again")).toBeNull();
	});

	it("EmptyState shows a title and no description", () => {
		render(() => <EmptyState title="Nothing here" />);
		expect(screen.getByRole("heading", { name: "Nothing here" })).toBeTruthy();
		expect(document.querySelector("p")).toBeNull();
	});

	it("EmptyState shows the description when given", () => {
		render(() => <EmptyState title="Nothing here" description="Try later." />);
		expect(screen.getByText("Try later.")).toBeTruthy();
	});
});
