import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { isWaypointStop } from "@/lib/schedule";
import { fiveStops } from "@/test/stops";
import { MapLegend } from "./MapLegend";

const direct = fiveStops.filter((s) => !isWaypointStop(s.kind));

describe("MapLegend", () => {
	it("shows text for every symbol, including stops on the way when the trip has them", () => {
		render(() => <MapLegend stops={fiveStops} />);
		for (const t of ["Start / end", "Stop on the way", "Route"]) {
			expect(screen.getByText(t)).toBeTruthy();
		}
		const list = screen.getByRole("list", { name: "Map key" });
		expect(list.children).toHaveLength(3);
		expect(screen.getAllByRole("listitem")).toHaveLength(3);
	});

	it("hides 'Stop on the way' on a trip with only a start and an end", () => {
		render(() => <MapLegend stops={direct} />);
		expect(screen.queryByText("Stop on the way")).toBeNull();
		expect(screen.getByRole("list", { name: "Map key" }).children).toHaveLength(
			2,
		);
	});

	it("takes Japanese labels", () => {
		render(() => (
			<MapLegend
				stops={fiveStops}
				labels={{
					endpoints: "出発地・到着地",
					waypoint: "途中の立ち寄り先",
					route: "ルート",
				}}
			/>
		));
		expect(screen.getByText("途中の立ち寄り先")).toBeTruthy();
		expect(screen.getByText("出発地・到着地")).toBeTruthy();
		expect(screen.queryByText("Route")).toBeNull();
	});
});
