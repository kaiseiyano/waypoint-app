import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { waypointSchedule } from "@/lib/api/fixtures";
import { toTripView } from "@/lib/schedule";
import { StopList } from "./StopList";

const stops = toTripView(waypointSchedule.trips[0]).stops;

describe("StopList", () => {
	it("renders the spec's waypoint trip in driving order", () => {
		render(() => <StopList stops={stops} />);
		const list = screen.getAllByRole("list")[0];
		const items = Array.from(list.children) as HTMLElement[];
		expect(items).toHaveLength(4);
		expect(items[0]).toHaveTextContent("Kanazawa depot");
		expect(items[3]).toHaveTextContent("Niigata market");
	});

	it("shows the leg from the last stop on every stop but the first", () => {
		render(() => <StopList stops={stops} />);
		const items = Array.from(
			screen.getAllByRole("list")[0].children,
		) as HTMLElement[];
		expect(items[0]).not.toHaveTextContent("drive");
		for (const item of items.slice(1))
			expect(item).toHaveTextContent(/km · .* drive/);
	});

	it("lists one line per action and marks the stops on the way", () => {
		render(() => <StopList stops={stops} />);
		const items = Array.from(
			screen.getAllByRole("list")[0].children,
		) as HTMLElement[];
		for (const [i, stop] of stops.entries()) {
			for (const action of stop.actions) {
				expect(items[i]).toHaveTextContent(action.text);
			}
		}
		expect(items.map((i) => i.textContent?.includes("On the way"))).toEqual([
			false,
			true,
			true,
			false,
		]);
	});

	it("shows arrive and leave times in JST", () => {
		render(() => <StopList stops={stops} />);
		const times = screen.getAllByRole("listitem")[0].querySelectorAll("time");
		expect(times).toHaveLength(2);
		expect(times[0].getAttribute("datetime")).toBe(stops[0].arrivesAt);
		expect(times[1].getAttribute("datetime")).toBe(stops[0].departsAt);
	});

	it("shows an empty state", () => {
		render(() => <StopList stops={[]} />);
		expect(screen.getByText("No stops yet.")).toBeTruthy();
	});
});
