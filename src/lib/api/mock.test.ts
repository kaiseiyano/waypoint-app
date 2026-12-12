import { describe, expect, it } from "vitest";
import { NotFoundError } from "./errors";
import { defaultFixtures } from "./fixtures";
import { createMockApi } from "./mock";

const api = () => createMockApi(defaultFixtures, { latencyMs: 0 });

describe("mock api", () => {
	it("sorts every list despite scrambled fixtures", async () => {
		expect(defaultFixtures.trips[0]?.id).toBe("T-112");
		expect((await api().listTrips()).map((t) => t.id)).toEqual([
			"T-107",
			"T-112",
		]);
		expect((await api().listStops("T-112")).map((s) => s.sequence)).toEqual([
			1, 2, 3, 4, 5,
		]);
		expect((await api().listMessages("S-01")).map((m) => m.id)).toEqual([
			"M-01",
			"M-02",
		]);
	});

	it("rejects unknown ids with NotFoundError", async () => {
		await expect(api().getTrip("T-999")).rejects.toBeInstanceOf(NotFoundError);
		await expect(api().listStops("T-999")).rejects.toThrow(
			"Trip T-999 not found",
		);
	});

	it("finds the current trip by driver", async () => {
		expect((await api().getCurrentTrip("D-01"))?.id).toBe("T-112");
		expect(await api().getCurrentTrip("D-99")).toBeNull();
	});

	it("returns copies", async () => {
		const a = api();
		const trips = await a.listTrips();
		trips[0]!.status = "unmatched";
		trips[0]!.origin.name = "changed";
		const again = await a.listTrips();
		expect(again[0]!.status).toBe("approved");
		expect(again[0]!.origin.name).toBe("Kanazawa depot");
	});
});
