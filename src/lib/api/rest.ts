// WaypointApi over HTTP, following waypoint-backend/openapi.yaml (0.2.0).
// The only module that knows URLs, methods and status codes.
import type {
	ApiErrorBody,
	Booking,
	BookingSummary,
	Driver,
	DriverSchedule,
	Warehouse,
} from "@/lib/domain";
import { ApiError, NotFoundError } from "./errors";
import type { SaveResult, WaypointApi } from "./types";

export interface RestApiOptions {
	/** Base URL including the version prefix, e.g. "http://127.0.0.1:8080/api/v1". */
	baseUrl: string;
	/** The signed-in user's bearer token, or null to send none. Asked before every request. */
	token: () => Promise<string | null>;
	/** Injected in tests; defaults to the global fetch. */
	fetch?: typeof fetch;
}

const NETWORK_MESSAGE =
	"We couldn't reach Waypoint. Check your connection and try again.";

function fallbackError(status: number): ApiError {
	const code =
		status === 401
			? "unauthorized"
			: status === 403
				? "forbidden"
				: status === 404
					? "not_found"
					: status === 422
						? "invalid_input"
						: status >= 500
							? "server_error"
							: "invalid_request";
	const message =
		status >= 500
			? "Waypoint had a problem. Please try again."
			: `The request failed (${status}).`;
	return new ApiError(code, message, { status });
}

function isErrorBody(value: unknown): value is ApiErrorBody {
	const v = value as Partial<ApiErrorBody> | null;
	return (
		typeof v === "object" &&
		v !== null &&
		typeof v.code === "string" &&
		typeof v.message === "string"
	);
}

async function toApiError(res: Response): Promise<ApiError> {
	let body: unknown;
	try {
		body = await res.json();
	} catch {
		return fallbackError(res.status);
	}
	if (!isErrorBody(body)) return fallbackError(res.status);
	return new ApiError(body.code, body.message, {
		status: res.status,
		field: typeof body.field === "string" ? body.field : undefined,
	});
}

function isAbort(e: unknown): boolean {
	return (
		typeof e === "object" &&
		e !== null &&
		(e as { name?: unknown }).name === "AbortError"
	);
}

export function createRestApi(options: RestApiOptions): WaypointApi {
	const base = options.baseUrl.replace(/\/+$/, "");
	const doFetch = options.fetch ?? ((...args) => globalThis.fetch(...args));

	/** Sends one request; resolves to the response for any 2xx, rejects with ApiError otherwise. */
	async function send(
		method: "GET" | "POST" | "PUT",
		path: string,
		init?: { body?: unknown; signal?: AbortSignal },
	): Promise<Response> {
		const headers: Record<string, string> = { Accept: "application/json" };
		const token = await options.token();
		if (token) headers.Authorization = `Bearer ${token}`;
		if (init?.body !== undefined) headers["Content-Type"] = "application/json";
		let res: Response;
		try {
			res = await doFetch(`${base}${path}`, {
				method,
				headers,
				body: init?.body === undefined ? undefined : JSON.stringify(init.body),
				signal: init?.signal,
			});
		} catch (e) {
			if (isAbort(e)) throw e;
			throw new ApiError("network", NETWORK_MESSAGE, { status: 0, cause: e });
		}
		if (!res.ok) throw await toApiError(res);
		return res;
	}

	async function json<T>(res: Response): Promise<T> {
		try {
			return (await res.json()) as T;
		} catch (e) {
			if (isAbort(e)) throw e;
			throw new ApiError(
				"invalid_response",
				"Waypoint sent a reply the app couldn't read. Please try again.",
				{ status: res.status, cause: e },
			);
		}
	}

	const saved = (res: Response): SaveResult =>
		res.status === 201 ? "created" : "replaced";
	const segment = (id: string) => encodeURIComponent(id);

	return {
		async listBookings(opts) {
			const res = await send("GET", "/bookings", { signal: opts?.signal });
			return json<BookingSummary[]>(res);
		},

		async getBooking(id, opts) {
			try {
				const res = await send("GET", `/bookings/${segment(id)}`, {
					signal: opts?.signal,
				});
				return await json<Booking>(res);
			} catch (e) {
				if (e instanceof ApiError && e.status === 404)
					throw new NotFoundError("Booking", id);
				throw e;
			}
		},

		async createBooking(input) {
			const res = await send("POST", "/bookings", { body: input });
			return json<BookingSummary>(res);
		},

		async listWarehouses(opts) {
			const res = await send("GET", "/warehouses", { signal: opts?.signal });
			return json<Warehouse[]>(res);
		},

		async putWarehouse(id, input) {
			return saved(
				await send("PUT", `/warehouses/${segment(id)}`, { body: input }),
			);
		},

		async getDriver(opts) {
			try {
				const res = await send("GET", "/drivers/me", { signal: opts?.signal });
				return await json<Driver>(res);
			} catch (e) {
				if (e instanceof ApiError && e.status === 404) return null;
				throw e;
			}
		},

		async updateDriver(driver) {
			return saved(await send("PUT", "/drivers/me", { body: driver }));
		},

		async getSchedule(opts) {
			const query = opts?.after === undefined ? "" : `?after=${opts.after}`;
			const res = await send("GET", `/drivers/me/schedule${query}`, {
				signal: opts?.signal,
			});
			if (res.status === 204) return null;
			return json<DriverSchedule>(res);
		},
	};
}
