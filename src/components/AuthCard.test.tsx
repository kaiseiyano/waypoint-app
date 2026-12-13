import { flush } from "solid-js";
import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { AuthCard } from "./AuthCard";

describe("AuthCard", () => {
	it("renders one h1, children and footer inside main", () => {
		render(() => (
			<AuthCard
				title="Sign in"
				description="Welcome"
				footer={<span>Help</span>}
			>
				<p>Body</p>
			</AuthCard>
		));
		flush();
		expect(screen.getByRole("main")).toBeTruthy();
		const h1 = screen.getAllByRole("heading", { level: 1 });
		expect(h1).toHaveLength(1);
		expect(h1[0]).toHaveTextContent("Sign in");
		expect(screen.getByText("Welcome")).toBeTruthy();
		expect(screen.getByText("Body")).toBeTruthy();
		expect(screen.getByText("Help")).toBeTruthy();
		expect(screen.getByText("Waypoint")).toBeTruthy();
	});

	it("omits description and footer when not given", () => {
		render(() => <AuthCard title="Hi" />);
		flush();
		expect(screen.queryByText("Help")).toBeNull();
	});
});
