import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { defaultFixtures } from "@/lib/api/fixtures";
import { StopList } from "./StopList";

const sorted = defaultFixtures.stops
	.slice()
	.sort((a, b) => a.sequence - b.sequence);

describe("StopList", () => {
	it("renders stops in the given order with the Added badge", () => {
		render(() => <StopList stops={sorted} />);
		const items = screen.getAllByRole("listitem");
		expect(items).toHaveLength(5);
		expect(items[0]).toHaveTextContent("Kanazawa depot");
		expect(items[1]).toHaveTextContent("Added +16 min");
		expect(items[1]).toHaveTextContent("15:55");
		expect(items[0]).not.toHaveTextContent("Added");
	});
	it("shows an empty state", () => {
		render(() => <StopList stops={[]} />);
		expect(screen.getByText("No stops yet.")).toBeTruthy();
	});
});
