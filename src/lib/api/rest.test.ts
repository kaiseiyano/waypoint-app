import { describe, expect, it, vi } from "vitest";
import type { BookingInput } from "@/lib/domain";
import { ApiError, NotFoundError } from "./errors";
import {
	conventionalSchedule,
	demoDriver,
	hakusanWarehouse,
	peachesBooking,
	waypointSchedule,
} from "./fixtures";
import { createRestApi } from "./rest";

const BASE = "http://127.0.0.1:8080/api/v1";

interface Call {
	url: string;
	method: string;
	headers: Record<string, string>;
	body: unknown;
	signal: AbortSignal | undefined;
}

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
const empty = (status: number) => new Response(null, { status });

/** A REST client over a fake fetch that answers with `respond` and records each call. */
function client(
	respond: (call: Call) => Response | Promise<Response>,
	token: string | null = "shipper-demo",
) {
	const calls: Call[] = [];
	const fetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
		const call: Call = {
			url: String(url),
			method: init?.method ?? "GET",
			headers: { ...(init?.headers as Record<string, string>) },
			body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body,
			signal: init?.signal ?? undefined,
		};
		calls.push(call);
		return respond(call);
	});
	const api = createRestApi({
		baseUrl: `${BASE}/`,
		token: async () => token,
		fetch: fetch as unknown as typeof globalThis.fetch,
	});
	return { api, calls };
}

async function rejection(p: Promise<unknown>): Promise<ApiError> {
	const err = await p.then(
		() => null,
		(e: unknown) => e,
	);
	expect(err).toBeInstanceOf(ApiError);
	return err as ApiError;
}

const input: BookingInput = peachesBooking.load;

describe("rest api: requests", () => {
	it("GETs the bookings with the bearer token and no body", async () => {
		const { api, calls } = client(() =>
			json(200, [{ id: "B-0467", cargo: "Peaches", status: "scheduled" }]),
		);
		expect(await api.listBookings()).toEqual([
			{ id: "B-0467", cargo: "Peaches", status: "scheduled" },
		]);
		expect(calls).toEqual([
			{
				url: `${BASE}/bookings`,
				method: "GET",
				headers: {
					Accept: "application/json",
					Authorization: "Bearer shipper-demo",
				},
				body: undefined,
				signal: undefined,
			},
		]);
	});

	it("sends no Authorization header without a token", async () => {
		const { api, calls } = client(() => json(200, []), null);
		await api.listWarehouses();
		expect(calls[0].headers).not.toHaveProperty("Authorization");
	});

	it("POSTs a booking as JSON and returns its summary", async () => {
		const { api, calls } = client(() =>
			json(201, { id: "B-0468", cargo: "Peaches", status: "scheduled" }),
		);
		expect(await api.createBooking(input)).toEqual({
			id: "B-0468",
			cargo: "Peaches",
			status: "scheduled",
		});
		expect(calls[0]).toMatchObject({
			url: `${BASE}/bookings`,
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: input,
		});
	});

	it("encodes ids in the path", async () => {
		const { api, calls } = client((c) =>
			c.method === "PUT" ? empty(204) : json(200, peachesBooking),
		);
		await api.getBooking("B 1/2");
		await api.putWarehouse("WH a/b", hakusanWarehouse);
		expect(calls.map((c) => c.url)).toEqual([
			`${BASE}/bookings/B%201%2F2`,
			`${BASE}/warehouses/WH%20a%2Fb`,
		]);
	});

	it("PUTs a warehouse and tells created from replaced", async () => {
		const { warehouseId, ...body } = hakusanWarehouse;
		const statuses = [201, 204];
		const { api, calls } = client(() => empty(statuses.shift()!));
		expect(await api.putWarehouse(warehouseId, body)).toBe("created");
		expect(await api.putWarehouse(warehouseId, body)).toBe("replaced");
		expect(calls[0]).toMatchObject({
			url: `${BASE}/warehouses/WH-hakusan`,
			method: "PUT",
			body,
		});
	});

	it("PUTs the driver to /drivers/me and tells created from replaced", async () => {
		const statuses = [201, 204];
		const { api, calls } = client(
			() => empty(statuses.shift()!),
			"driver-demo",
		);
		expect(await api.updateDriver(demoDriver)).toBe("created");
		expect(await api.updateDriver(demoDriver)).toBe("replaced");
		expect(calls[0]).toMatchObject({
			url: `${BASE}/drivers/me`,
			method: "PUT",
			headers: { Authorization: "Bearer driver-demo" },
			body: demoDriver,
		});
	});

	it("passes the abort signal on reads", async () => {
		const { api, calls } = client(() => json(200, []));
		const controller = new AbortController();
		await api.listBookings({ signal: controller.signal });
		await api.listWarehouses({ signal: controller.signal });
		expect(calls.map((c) => c.signal)).toEqual([
			controller.signal,
			controller.signal,
		]);
	});
});

describe("rest api: the spec's examples", () => {
	it("reads B-0467, WH-hakusan and the demo driver as the spec shows them", async () => {
		const answers = [
			json(200, peachesBooking),
			json(200, [hakusanWarehouse]),
			json(200, demoDriver),
		];
		const { api } = client(() => answers.shift()!);
		expect(await api.getBooking("B-0467")).toEqual(peachesBooking);
		expect(await api.listWarehouses()).toEqual([hakusanWarehouse]);
		expect(await api.getDriver()).toEqual(demoDriver);
	});
});

describe("rest api: schedule long-poll", () => {
	it("asks without `after` first, then with the last revision", async () => {
		const answers = [
			json(200, conventionalSchedule),
			json(200, waypointSchedule),
		];
		const { api, calls } = client(() => answers.shift()!, "driver-demo");
		expect(await api.getSchedule()).toEqual(conventionalSchedule);
		expect(await api.getSchedule({ after: 3 })).toEqual(waypointSchedule);
		expect(calls.map((c) => c.url)).toEqual([
			`${BASE}/drivers/me/schedule`,
			`${BASE}/drivers/me/schedule?after=3`,
		]);
	});

	it("returns null for a 204 (nothing changed)", async () => {
		const { api } = client(() => empty(204), "driver-demo");
		expect(await api.getSchedule({ after: 7 })).toBeNull();
	});

	it("rejects with the AbortError itself when aborted", async () => {
		const { api } = client(
			// As fetch does: reject at once if already aborted, else when the signal aborts.
			(c) =>
				new Promise<Response>((_, reject) => {
					const abort = () =>
						reject(
							new DOMException("The operation was aborted.", "AbortError"),
						);
					if (c.signal?.aborted) abort();
					c.signal?.addEventListener("abort", abort);
				}),
			"driver-demo",
		);
		const controller = new AbortController();
		const pending = api.getSchedule({ after: 7, signal: controller.signal });
		controller.abort();
		const err = await pending.then(
			() => null,
			(e: unknown) => e,
		);
		expect(err).toBeInstanceOf(DOMException);
		expect((err as DOMException).name).toBe("AbortError");
	});
});

describe("rest api: errors", () => {
	it("turns an error body into an ApiError with its code, status and field", async () => {
		const { api } = client(() =>
			json(422, {
				code: "invalid_input",
				message: "Pallets must be positive.",
				field: "/pallets",
			}),
		);
		const err = await rejection(api.createBooking(input));
		expect(err).toMatchObject({
			code: "invalid_input",
			message: "Pallets must be positive.",
			status: 422,
			field: "/pallets",
		});
	});

	it("keeps 401 and 403 apart", async () => {
		const answers = [
			json(401, {
				code: "unauthorized",
				message: "Provide a valid bearer token.",
			}),
			json(403, { code: "forbidden", message: "Driver account required." }),
		];
		const { api } = client(() => answers.shift()!);
		expect(await rejection(api.listBookings())).toMatchObject({
			code: "unauthorized",
			status: 401,
		});
		expect(await rejection(api.getSchedule())).toMatchObject({
			code: "forbidden",
			status: 403,
		});
	});

	it("makes a missing booking a NotFoundError, and a missing driver null", async () => {
		const notFound = () =>
			json(404, { code: "not_found", message: "Resource not found." });
		const { api } = client(notFound);
		const err = await rejection(api.getBooking("B-9999"));
		expect(err).toBeInstanceOf(NotFoundError);
		expect(err.message).toBe("Booking B-9999 not found.");
		expect(await api.getDriver()).toBeNull();
	});

	it("falls back by status when the body isn't an error body", async () => {
		const answers = [
			new Response("<html>Bad gateway</html>", { status: 502 }),
			json(400, { nope: true }),
			empty(401),
		];
		const { api } = client(() => answers.shift()!);
		expect(await rejection(api.listBookings())).toMatchObject({
			code: "server_error",
			status: 502,
			message: "Waypoint had a problem. Please try again.",
		});
		expect(await rejection(api.listBookings())).toMatchObject({
			code: "invalid_request",
			status: 400,
		});
		expect(await rejection(api.listBookings())).toMatchObject({
			code: "unauthorized",
			status: 401,
		});
	});

	it("turns a failed fetch into a network error with status 0", async () => {
		const { api } = client(() => {
			throw new TypeError("Failed to fetch");
		});
		const err = await rejection(api.listWarehouses());
		expect(err).toMatchObject({ code: "network", status: 0 });
		expect(err.cause).toBeInstanceOf(TypeError);
	});

	it("says so when a success reply isn't JSON", async () => {
		const { api } = client(() => new Response("not json", { status: 200 }));
		expect(await rejection(api.listBookings())).toMatchObject({
			code: "invalid_response",
			status: 200,
		});
	});
});
