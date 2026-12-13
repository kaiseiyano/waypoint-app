import { render, screen, within } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { defaultFixtures } from "@/lib/api/fixtures";
import type { TripUpdate } from "@/lib/domain";
import { TripUpdateList } from "./TripUpdateList";

const fixture = defaultFixtures.tripUpdates[0]!;

describe("TripUpdateList", () => {
	it("shows an empty state", () => {
		render(() => <TripUpdateList updates={[]} />);
		expect(screen.getByText("No changes to your trip yet.")).toBeTruthy();
	});
	it("renders an update with its time and stops", () => {
		render(() => <TripUpdateList updates={[fixture]} />);
		const item = screen.getAllByRole("listitem")[0]!;
		expect(item).toHaveTextContent("2 stops added by matching");
		expect(item).toHaveTextContent("+28 min");
		expect(item).toHaveTextContent("14:21");
		expect(within(item).getByText("Hakusan base (Namerikawa)")).toBeTruthy();
		expect(item).toHaveTextContent("+16 min");
		expect(item).toHaveTextContent("Uozu");
		expect(item).toHaveTextContent("+12 min");
	});
	it("uses the singular for one stop and keeps the given order", () => {
		const one: TripUpdate = {
			...fixture,
			id: "U-2",
			addedMinutes: 9,
			stops: [fixture.stops[0]!],
		};
		render(() => <TripUpdateList updates={[one, fixture]} />);
		const top = screen.getAllByRole("listitem");
		expect(top[0]).toHaveTextContent("1 stop added by matching");
		expect(top.some((i) => i.textContent?.includes("2 stops added"))).toBe(
			true,
		);
		const titles = screen
			.getAllByText(/stops? added by matching/)
			.map((e) => e.textContent);
		expect(titles).toEqual([
			"1 stop added by matching",
			"2 stops added by matching",
		]);
	});
});
