import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { defaultFixtures } from "@/lib/api/fixtures";
import { MapLegend } from "./MapLegend";

const t112 = defaultFixtures.stops.filter((s) => s.tripId === "T-112");
const plain = t112.filter((s) => !s.addedByMatching);

describe("MapLegend", () => {
	it("shows text for every symbol, including added stops when the trip has them", () => {
		render(() => <MapLegend stops={t112} />);
		for (const t of [
			"Start / end",
			"Planned stop",
			"Added by matching",
			"Route",
		]) {
			expect(screen.getByText(t)).toBeTruthy();
		}
		const list = screen.getByRole("list", { name: "Map key" });
		expect(list.children).toHaveLength(4);
		expect(screen.getAllByRole("listitem")).toHaveLength(4);
	});

	it("hides 'Added by matching' when no stop was added", () => {
		render(() => <MapLegend stops={plain} />);
		expect(screen.queryByText("Added by matching")).toBeNull();
		expect(screen.getByRole("list", { name: "Map key" }).children).toHaveLength(
			3,
		);
	});

	it("takes Japanese labels", () => {
		render(() => (
			<MapLegend
				stops={t112}
				labels={{
					endpoints: "出発地・到着地",
					planned: "予定の立ち寄り先",
					added: "マッチングで追加",
					route: "ルート",
				}}
			/>
		));
		expect(screen.getByText("マッチングで追加")).toBeTruthy();
		expect(screen.getByText("出発地・到着地")).toBeTruthy();
		expect(screen.queryByText("Route")).toBeNull();
	});
});
