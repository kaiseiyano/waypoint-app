// In-memory WaypointApi that behaves like waypoint-backend: the same shapes, status codes,
// ordering and role rules. Returns deep copies so callers cannot change its data.
import { checkBookingInput } from "@/lib/booking";
import type {
	Booking,
	BookingSummary,
	DriverId,
	DriverSchedule,
	ShipperId,
} from "@/lib/domain";
import { checkDriver, isOnShift } from "@/lib/driver";
import { checkWarehouseInput } from "@/lib/warehouse";
import { ApiError, NotFoundError } from "./errors";
import type { FixtureBooking, Fixtures } from "./fixtures";
import type { WaypointApi } from "./types";

/** Who is calling, as the backend reads it from the token. */
export type MockCaller =
	| { role: "shipper"; shipperId: ShipperId }
	| { role: "driver"; driverId: DriverId };

export interface MockApiOptions {
	/** The caller, or null for no valid token (every call then fails with 401). */
	caller: () => Promise<MockCaller | null> | MockCaller | null;
	/** Delay before every response. Default 150 ms. */
	latencyMs?: number;
	/** How long a new booking stays "pending" before it is planned. Default 1500 ms. */
	planningMs?: number;
	/** How long getSchedule waits for a change before answering null (204). Default 25 s, as the backend. */
	longPollMs?: number;
	now?: () => Date;
}

/** Why the mock leaves a load unassigned: it has no chilled trucks to plan with. */
export const MOCK_UNASSIGNED_REASON =
	"No chilled truck is available during the requested window.";

const HOUR_MS = 60 * 60 * 1000;

function abortError(): Error {
	return new DOMException("The operation was aborted.", "AbortError");
}

/** Resolves after `ms`, or rejects with an AbortError as soon as `signal` aborts. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) return reject(abortError());
		const timer = setTimeout(() => {
			signal?.removeEventListener("abort", onAbort);
			resolve();
		}, ms);
		const onAbort = () => {
			clearTimeout(timer);
			reject(abortError());
		};
		signal?.addEventListener("abort", onAbort, { once: true });
	});
}

const toUtc = (ms: number) =>
	new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");

export function createMockApi(
	fixtures: Fixtures,
	options: MockApiOptions,
): WaypointApi {
	const latencyMs = options.latencyMs ?? 150;
	const planningMs = options.planningMs ?? 1500;
	const longPollMs = options.longPollMs ?? 25_000;
	const now = options.now ?? (() => new Date());
	const data = structuredClone(fixtures);
	/** When each still-pending booking gets planned, in epoch ms. */
	const planAt = new Map<string, number>();

	const unauthorized = () =>
		new ApiError("unauthorized", "Provide a valid bearer token.", {
			status: 401,
		});
	const forbidden = (role: string) =>
		new ApiError("forbidden", `${role} account required.`, { status: 403 });
	const invalid = (message: string, field?: string) =>
		new ApiError("invalid_input", message, { status: 422, field });

	async function shipper(signal?: AbortSignal): Promise<ShipperId> {
		await wait(latencyMs, signal);
		const caller = await options.caller();
		if (!caller) throw unauthorized();
		if (caller.role !== "shipper") throw forbidden("Shipper");
		return caller.shipperId;
	}

	async function driver(signal?: AbortSignal): Promise<DriverId> {
		await wait(latencyMs, signal);
		const caller = await options.caller();
		if (!caller) throw unauthorized();
		if (caller.role !== "driver") throw forbidden("Driver");
		return caller.driverId;
	}

	/** Plans every booking whose planning time has come: chilled loads stay unassigned. */
	function settle(record: FixtureBooking): Booking {
		const due = planAt.get(record.booking.id);
		if (due === undefined || now().getTime() < due) return record.booking;
		planAt.delete(record.booking.id);
		const { id, load } = record.booking;
		const readyMs = Date.parse(load.readyAt);
		record.booking = load.chilled
			? { id, load, status: "unassigned", reason: MOCK_UNASSIGNED_REASON }
			: {
					id,
					load,
					status: "scheduled",
					assignment: {
						method: "conventional",
						pickupAt: load.readyAt,
						dropoffAt: toUtc(
							Math.min(Date.parse(load.deliverBy), readyMs + 3 * HOUR_MS),
						),
					},
				};
		return record.booking;
	}

	const summary = (b: Booking): BookingSummary => ({
		id: b.id,
		cargo: b.load.cargo,
		status: b.status,
	});

	const nextBookingId = (): string => {
		const highest = data.bookings.reduce((max, r) => {
			const n = Number(/^B-(\d+)$/.exec(r.booking.id)?.[1]);
			return Number.isFinite(n) && n > max ? n : max;
		}, 0);
		return `B-${String(highest + 1).padStart(4, "0")}`;
	};

	return {
		async listBookings(opts) {
			const owner = await shipper(opts?.signal);
			return structuredClone(
				data.bookings
					.filter((r) => r.owner === owner)
					.reverse()
					.map((r) => summary(settle(r))),
			);
		},

		async getBooking(id, opts) {
			const owner = await shipper(opts?.signal);
			const record = data.bookings.find(
				(r) => r.owner === owner && r.booking.id === id,
			);
			if (!record) throw new NotFoundError("Booking", id);
			return structuredClone(settle(record));
		},

		async createBooking(input) {
			const owner = await shipper();
			const problem = checkBookingInput(input, now());
			if (problem) throw invalid(problem.message, problem.field);
			const warehouses = data.warehouses[owner] ?? [];
			for (const end of ["pickup", "dropoff"] as const) {
				const location = input[end];
				if (
					"warehouseId" in location &&
					!warehouses.some((w) => w.warehouseId === location.warehouseId)
				)
					throw invalid(
						"Unknown warehouse for this shipper.",
						`/${end}/warehouseId`,
					);
			}
			const booking: Booking = {
				id: nextBookingId(),
				load: { ...structuredClone(input), cargo: input.cargo.trim() },
				status: "pending",
			};
			data.bookings.push({ owner, booking });
			planAt.set(booking.id, now().getTime() + planningMs);
			return summary(booking);
		},

		async listWarehouses(opts) {
			const owner = await shipper(opts?.signal);
			return structuredClone(
				[...(data.warehouses[owner] ?? [])].sort((a, b) =>
					a.warehouseId < b.warehouseId
						? -1
						: a.warehouseId > b.warehouseId
							? 1
							: 0,
				),
			);
		},

		async putWarehouse(id, input) {
			const owner = await shipper();
			const problem = checkWarehouseInput(input);
			if (problem) throw invalid(problem);
			const list = (data.warehouses[owner] ??= []);
			const index = list.findIndex((w) => w.warehouseId === id);
			const warehouse = { ...structuredClone(input), warehouseId: id };
			if (index >= 0) {
				list[index] = warehouse;
				return "replaced";
			}
			list.push(warehouse);
			return "created";
		},

		async getDriver(opts) {
			const id = await driver(opts?.signal);
			const found = data.drivers[id];
			if (!found) return null;
			const copy = structuredClone(found);
			if (!isOnShift(copy, now())) delete copy.location;
			return copy;
		},

		async updateDriver(input) {
			const id = await driver();
			const problem = checkDriver(input, now());
			if (problem) throw invalid(problem);
			const existed = id in data.drivers;
			data.drivers[id] = structuredClone(input);
			return existed ? "replaced" : "created";
		},

		async getSchedule(opts) {
			const id = await driver(opts?.signal);
			const current = (): DriverSchedule =>
				data.schedules[id] ?? { revision: 0, trips: [] };
			if (opts?.after === undefined || opts.after !== current().revision)
				return structuredClone(current());
			// Nothing has changed: hold the request as the backend does, then answer 204.
			await wait(longPollMs, opts.signal);
			return opts.after !== current().revision
				? structuredClone(current())
				: null;
		},
	};
}
