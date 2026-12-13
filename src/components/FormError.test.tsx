import { flush } from "solid-js";
import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { FormError } from "./FormError";

describe("FormError", () => {
	it("renders nothing without a message", () => {
		render(() => <FormError />);
		flush();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("renders an alert with a message", () => {
		render(() => <FormError message="Sign-in failed. Try again." />);
		flush();
		expect(screen.getByRole("alert")).toHaveTextContent("Sign-in failed");
	});
});
