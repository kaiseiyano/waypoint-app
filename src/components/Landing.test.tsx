import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { Landing } from "@/components/Landing";
import { planPriceWithPeriodText } from "@/lib/plan";

describe("Landing", () => {
	it("has one h1, section headings, links and the plan price", () => {
		render(() => <Landing />);
		expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
		expect(screen.getByRole("heading", { name: "How it works" })).toBeTruthy();
		expect(screen.getByRole("link", { name: "Get started" })).toHaveAttribute(
			"href",
			"/login",
		);
		expect(
			screen.getAllByRole("link", { name: "See pricing" })[0],
		).toHaveAttribute("href", "/pricing");
		expect(
			screen.getByText(new RegExp(planPriceWithPeriodText())),
		).toBeTruthy();
	});
});
