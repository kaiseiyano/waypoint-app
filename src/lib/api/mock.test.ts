import { describe, expect, it } from "vitest";
import type { BookingInput, Driver, WarehouseInput } from "@/lib/domain";
import { ApiError, NotFoundError } from "./errors";
import {
	defaultFixtures,
	demoDriver,
	hakusanWarehouse,
	peachesBooking,
	waypointSchedule,
	type Fixtures,
} from "./fixtures";
import { createMockApi, MOCK_UNASSIGNED_REASON, type MockCaller } from "./mock";

const S01: MockCaller = { role: "shipper", shipperId: "S-01" };
const S02: MockCaller = { role: "shipper", shipperId: "S-02" };
const D01: MockCaller = { role: "driver", driverId: "D-01" };
const D03: MockCaller = { role: "driver", driverId: "D-03" };

/** 12:00 JST on the fixtures' day, before every shift starts. */
const NOON = new Date("2026-12-12T03:00:00Z");

function mock(
	caller: MockCaller | null,
	opts: { now?: () => Date; fixtures?: Fixtures; longPollMs?: number } = {},
) {
	return createMockApi(opts.fixtures ?? defaultFixtures, {
		caller: () => caller,
		latencyMs: 0,
		planningMs: 1000,
		longPollMs: opts.longPollMs ?? 10,
		now: opts.now ?? (() => NOON),
	});
}

async function rejection(p: Promise<unknown>): Promise<ApiError> {
	const err = await p.then(
		() => null,
		(e: unknown) => e,
	);
	expect(err).toBeInstanceOf(ApiError);
	return err as ApiError;
}

const input = (over: Partial<BookingInput> = {}): BookingInput => ({
	cargo: "  Pears ",
	pallets: 2,
	dimensionsCm: { length: 110, width: 110, height: 120 },
	pickup: { warehouseId: "WH-hakusan" },
	dropoff: { name: "Niigata market", lngLat: [139.036, 37.916] },
	readyAt: "2026-12-12T05:00:00Z",
	deliverBy: "2026-12-12T12:00:00Z",
	chilled: false,
	...over,
});

describe("mock api access", () => {
	it("answers 401 without a caller", async () => {
		const api = mock(null);
		for (const call of [
			api.listBookings(),
			api.listWarehouses(),
			api.getDriver(),
			api.getSchedule(),
		]) {
			const err = await rejection(call);
			expect(err.status).toBe(401);
			expect(err.code).toBe("unauthorized");
		}
	});

	it("answers 403 to the wrong role", async () => {
		const asDriver = await rejection(mock(D01).listBookings());
		expect(asDriver).toMatchObject({ status: 403, code: "forbidden" });
		expect(asDriver.message).toBe("Shipper account required.");
		const asShipper = await rejection(mock(S01).getSchedule());
		expect(asShipper).toMatchObject({ status: 403, code: "forbidden" });
		expect(asShipper.message).toBe("Driver account required.");
	});
});

describe("mock api bookings", () => {
	it("lists only the caller's bookings as summaries, newest first", async () => {
		expect(await mock(S01).listBookings()).toEqual([
			{ id: "B-0467", cargo: "Peaches", status: "scheduled" },
			{ id: "B-0317", cargo: "Apples", status: "unassigned" },
		]);
		expect((await mock(S02).listBookings()).map((b) => b.id)).toEqual([
			"B-0412",
			"B-0401",
		]);
	});

	it("returns the spec's B-0467 example, and 404 for another shipper's booking", async () => {
		expect(await mock(S01).getBooking("B-0467")).toEqual(peachesBooking);
		const err = await rejection(mock(S02).getBooking("B-0467"));
		expect(err).toBeInstanceOf(NotFoundError);
		expect(err.status).toBe(404);
		expect(err.message).toBe("Booking B-0467 not found.");
	});

	it("creates a pending booking with the next id and a trimmed cargo", async () => {
		const api = mock(S01);
		expect(await api.createBooking(input())).toEqual({
			id: "B-0468",
			cargo: "Pears",
			status: "pending",
		});
		expect((await api.listBookings())[0]).toEqual({
			id: "B-0468",
			cargo: "Pears",
			status: "pending",
		});
		const booking = await api.getBooking("B-0468");
		expect(booking.status).toBe("pending");
		expect(booking.load.cargo).toBe("Pears");
	});

	it("plans a dry load as a direct trip once planning time has passed", async () => {
		let now = NOON;
		const api = mock(S01, { now: () => now });
		const { id } = await api.createBooking(input());
		now = new Date(NOON.getTime() + 999);
		expect((await api.getBooking(id)).status).toBe("pending");
		now = new Date(NOON.getTime() + 1000);
		expect(await api.getBooking(id)).toMatchObject({
			status: "scheduled",
			assignment: {
				method: "conventional",
				pickupAt: "2026-12-12T05:00:00Z",
				// Three hours after ready, which is before the deadline.
				dropoffAt: "2026-12-12T08:00:00Z",
			},
		});
	});

	it("leaves a chilled load unassigned with a reason", async () => {
		let now = NOON;
		const api = mock(S01, { now: () => now });
		const { id } = await api.createBooking(input({ chilled: true }));
		now = new Date(NOON.getTime() + 5000);
		expect(await api.getBooking(id)).toMatchObject({
			status: "unassigned",
			reason: MOCK_UNASSIGNED_REASON,
		});
		expect((await api.listBookings())[0].status).toBe("unassigned");
	});

	it("caps the planned delivery at the deadline", async () => {
		let now = NOON;
		const api = mock(S01, { now: () => now });
		const { id } = await api.createBooking(
			input({ deliverBy: "2026-12-12T06:30:00Z" }),
		);
		now = new Date(NOON.getTime() + 1000);
		const booking = await api.getBooking(id);
		expect(booking.status === "scheduled" && booking.assignment.dropoffAt).toBe(
			"2026-12-12T06:30:00Z",
		);
	});

	it("answers 422 with the field for bad input", async () => {
		const api = mock(S01);
		const pallets = await rejection(api.createBooking(input({ pallets: 0 })));
		expect(pallets).toMatchObject({
			status: 422,
			code: "invalid_input",
			field: "/pallets",
		});
		const height = await rejection(
			api.createBooking(
				input({ dimensionsCm: { length: 110, width: 110, height: 0 } }),
			),
		);
		expect(height.field).toBe("/dimensionsCm/height");
	});

	it("answers 422 for a warehouse the shipper doesn't have", async () => {
		const err = await rejection(
			mock(S02).createBooking(
				input({ dropoff: { warehouseId: "WH-hakusan" } }),
			),
		);
		expect(err).toMatchObject({ status: 422, field: "/pickup/warehouseId" });
		const drop = await rejection(
			mock(S01).createBooking(input({ dropoff: { warehouseId: "WH-nope" } })),
		);
		expect(drop.field).toBe("/dropoff/warehouseId");
	});

	it("returns copies and never changes the fixtures", async () => {
		const api = mock(S01);
		const booking = await api.getBooking("B-0467");
		booking.load.cargo = "changed";
		expect((await api.getBooking("B-0467")).load.cargo).toBe("Peaches");
		await api.createBooking(input());
		expect(defaultFixtures.bookings).toHaveLength(4);
	});
});

describe("mock api warehouses", () => {
	const kanazawa: WarehouseInput = {
		place: { name: "Kanazawa depot", lngLat: [136.656, 36.578] },
		capacityPallets: 40,
		vacancies: [],
	};

	it("returns the spec's WH-hakusan example for S-01 and nothing for S-02", async () => {
		expect(await mock(S01).listWarehouses()).toEqual([hakusanWarehouse]);
		expect(await mock(S02).listWarehouses()).toEqual([]);
	});

	it("creates, then replaces, and lists by id", async () => {
		const api = mock(S01);
		expect(await api.putWarehouse("WH-kanazawa", kanazawa)).toBe("created");
		expect(await api.putWarehouse("WH-a", kanazawa)).toBe("created");
		expect((await api.listWarehouses()).map((w) => w.warehouseId)).toEqual([
			"WH-a",
			"WH-hakusan",
			"WH-kanazawa",
		]);
		expect(
			await api.putWarehouse("WH-kanazawa", {
				...kanazawa,
				capacityPallets: 60,
			}),
		).toBe("replaced");
		const saved = (await api.listWarehouses()).find(
			(w) => w.warehouseId === "WH-kanazawa",
		);
		expect(saved?.capacityPallets).toBe(60);
	});

	it("keeps each shipper's warehouses apart", async () => {
		const fixtures = structuredClone(defaultFixtures);
		await createMockApi(fixtures, {
			caller: () => S02,
			latencyMs: 0,
		}).putWarehouse("WH-hakusan", kanazawa);
		expect(fixtures.warehouses["S-01"]).toEqual([hakusanWarehouse]);
	});

	it("answers 422 with the backend's message for bad input", async () => {
		const err = await rejection(
			mock(S01).putWarehouse("WH-x", {
				...kanazawa,
				vacancies: [
					{
						startsAt: "2026-12-12T04:00:00Z",
						endsAt: "2026-12-12T05:00:00Z",
						availablePallets: 41,
					},
				],
			}),
		);
		expect(err).toMatchObject({ status: 422, code: "invalid_input" });
		expect(err.message).toBe(
			"Check warehouse capacity and free pallet counts.",
		);
	});
});

describe("mock api driver", () => {
	const duringShift = () => new Date("2026-12-12T06:00:00Z");

	it("returns the spec's driver example, with location only during a shift", async () => {
		expect(await mock(D01, { now: duringShift }).getDriver()).toEqual(
			demoDriver,
		);
		const offShift = await mock(D01).getDriver();
		expect(offShift).not.toHaveProperty("location");
		expect(offShift?.truckType).toBe("dry");
	});

	it("returns null for a driver who hasn't registered", async () => {
		expect(await mock(D03).getDriver()).toBeNull();
	});

	it("creates, then replaces", async () => {
		const api = mock(D03);
		const driver: Driver = {
			truckType: "chilled",
			capacityPallets: 10,
			availability: [],
		};
		expect(await api.updateDriver(driver)).toBe("created");
		expect(await api.getDriver()).toEqual(driver);
		expect(await api.updateDriver({ ...driver, capacityPallets: 12 })).toBe(
			"replaced",
		);
		expect((await api.getDriver())?.capacityPallets).toBe(12);
	});

	it("answers 422 for overlapping shifts", async () => {
		const shift = demoDriver.availability[0];
		const err = await rejection(
			mock(D01).updateDriver({
				truckType: "dry",
				capacityPallets: 16,
				availability: [shift, { ...shift, startsAt: "2026-12-12T06:00:00Z" }],
			}),
		);
		expect(err).toMatchObject({ status: 422, code: "invalid_input" });
		expect(err.message).toBe("Time windows must not overlap.");
	});
});

describe("mock api schedule", () => {
	it("returns the snapshot without `after`, or when `after` is behind", async () => {
		const api = mock(D01);
		expect(await api.getSchedule()).toEqual(waypointSchedule);
		expect((await api.getSchedule({ after: 3 }))?.revision).toBe(7);
	});

	it("holds the request when nothing changed, then answers null", async () => {
		const started = Date.now();
		expect(
			await mock(D01, { longPollMs: 30 }).getSchedule({ after: 7 }),
		).toBeNull();
		expect(Date.now() - started).toBeGreaterThanOrEqual(25);
	});

	it("stops holding when aborted", async () => {
		const controller = new AbortController();
		const pending = mock(D01, { longPollMs: 10_000 }).getSchedule({
			after: 7,
			signal: controller.signal,
		});
		controller.abort();
		await expect(pending).rejects.toMatchObject({ name: "AbortError" });
	});

	it("gives a driver with no plan revision 0 and no trips", async () => {
		expect(await mock(D03).getSchedule()).toEqual({ revision: 0, trips: [] });
	});
});
