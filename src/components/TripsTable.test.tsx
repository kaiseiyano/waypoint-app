import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import { defaultFixtures } from "@/lib/api/fixtures";
import { TripsTable } from "./TripsTable";

describe("TripsTable", () => {
	it("renders a row per trip with formatted time and percent", () => {
		render(() => <TripsTable trips={defaultFixtures.trips} />);
		expect(screen.getAllByRole("row")).toHaveLength(3);
		const row = screen.getByRole("rowheader", { name: "T-112" }).closest("tr")!;
		expect(row).toHaveTextContent("15:00");
		expect(row).toHaveTextContent("27%");
		expect(row).toHaveTextContent("Kanazawa depot → Niigata produce market");
		expect(row).toHaveTextContent("Proposed");
	});
	it("shows an empty state", () => {
		render(() => <TripsTable trips={[]} />);
		expect(screen.getByText("No return trips today.")).toBeTruthy();
		expect(screen.queryByRole("table")).toBeNull();
	});
});
