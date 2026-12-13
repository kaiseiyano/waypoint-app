import { flush } from "solid-js";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { GoogleSignInButton } from "./GoogleSignInButton";

describe("GoogleSignInButton", () => {
	it("calls onClick with the default label", () => {
		const onClick = vi.fn();
		render(() => <GoogleSignInButton onClick={onClick} />);
		flush();
		fireEvent.click(
			screen.getByRole("button", { name: "Continue with Google" }),
		);
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("is disabled and busy while pending, and ignores clicks", () => {
		const onClick = vi.fn();
		render(() => <GoogleSignInButton onClick={onClick} pending />);
		flush();
		const button = screen.getByRole("button", { name: "Opening Google…" });
		expect((button as HTMLButtonElement).disabled).toBe(true);
		expect(button.getAttribute("aria-busy")).toBe("true");
		fireEvent.click(button);
		expect(onClick).not.toHaveBeenCalled();
	});
});
