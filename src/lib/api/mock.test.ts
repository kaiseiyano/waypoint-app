import { describe, expect, it } from "vitest";
import type { BookingInput } from "@/lib/domain";
import { ApiError, isApiError, NotFoundError } from "./errors";
import { defaultFixtures } from "./fixtures";
import { createMockApi } from "./mock";
import { distanceKm, estimatePriceYen } from "./pricing";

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

describe("mock api bookings", () => {
	const now = new Date("2026-12-12T03:00:00Z"); // 12:00 JST
	const mk = () =>
		createMockApi(defaultFixtures, { latencyMs: 0, now: () => now });
	const input = (over: Partial<BookingInput> = {}): BookingInput => ({
		cargo: "  Pears, 10 boxes ",
		pallets: 2,
		pickupId: "P-toyama",
		dropoffId: "P-joetsu",
		readyAt: "2026-12-12T05:00:00Z",
		deliverBy: "2026-12-12T09:00:00Z",
		chilled: true,
		priority: false,
		...over,
	});

	it("sorts places by name, then id", async () => {
		const names = (await mk().listPlaces()).map((p) => p.name);
		expect(names).toEqual([...names].sort());
		expect(names).toHaveLength(8);
	});

	it("lists only that shipper's bookings, sorted by readyAt then id", async () => {
		const s1 = await mk().listBookings("S-01");
		expect(s1.map((b) => b.id)).toEqual(["B-0431", "B-0467", "B-0455"]);
		expect((await mk().listBookings("S-02")).map((b) => b.id)).toEqual([
			"B-0412",
		]);
		expect(await mk().listBookings("S-99")).toEqual([]);
	});

	it("creates an open booking that then shows in the list", async () => {
		const a = mk();
		const b = await a.createBooking("S-01", input());
		const pickup = defaultFixtures.places.find((p) => p.id === "P-toyama")!;
		const dropoff = defaultFixtures.places.find((p) => p.id === "P-joetsu")!;
		expect(b).toMatchObject({
			id: "B-0468",
			shipperId: "S-01",
			shipperName: "Hakusan Peach Growers Cooperative",
			cargo: "Pears, 10 boxes",
			pallets: 2,
			pickup,
			dropoff,
			chilled: true,
			status: "open",
		});
		expect(Number.isInteger(b.priceYen)).toBe(true);
		expect(b.priceYen).toBe(
			estimatePriceYen({
				pallets: 2,
				chilled: true,
				priority: false,
				distanceKm: distanceKm(pickup.lngLat, dropoff.lngLat),
			}),
		);
		expect((await a.listBookings("S-01")).map((x) => x.id)).toContain("B-0468");
	});

	it("keeps ids increasing", async () => {
		const a = mk();
		const ids = [];
		for (let i = 0; i < 3; i++)
			ids.push((await a.createBooking("S-02", input())).id);
		expect(ids).toEqual(["B-0468", "B-0469", "B-0470"]);
	});

	it("rejects with ApiError codes", async () => {
		const a = mk();
		const code = async (p: Promise<unknown>) => {
			try {
				await p;
			} catch (e) {
				expect(isApiError(e)).toBe(true);
				return (e as ApiError).code;
			}
			return "none";
		};
		expect(await code(a.createBooking("S-99", input()))).toBe(
			"unknown_shipper",
		);
		expect(await code(a.createBooking("S-01", input({ cargo: " " })))).toBe(
			"invalid_booking",
		);
		expect(
			await code(a.createBooking("S-01", input({ pickupId: "P-nowhere" }))),
		).toBe("unknown_place");
		await expect(
			a.createBooking("S-01", input({ pallets: 99 })),
		).rejects.toThrow(/16 pallets/);
		expect((await a.listBookings("S-01")).length).toBe(3);
	});

	it("returns copies and isolates instances", async () => {
		const a = mk();
		const created = await a.createBooking("S-01", input());
		created.pickup.name = "changed";
		const list = await a.listBookings("S-01");
		list[0]!.status = "open";
		list[0]!.pickup.name = "changed";
		const again = await a.listBookings("S-01");
		expect(again.find((b) => b.id === created.id)!.pickup.name).toBe(
			"Toyama city",
		);
		expect(again[0]!.status).toBe("confirmed");
		expect((await mk().listBookings("S-01")).map((b) => b.id)).not.toContain(
			created.id,
		);
	});
});
