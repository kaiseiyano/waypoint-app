/** Thrown by any WaypointApi implementation when an id is unknown. */
export class NotFoundError extends Error {
	constructor(kind: string, id: string) {
		super(`${kind} ${id} not found`);
		this.name = "NotFoundError";
	}
}

export type ApiErrorCode =
	| "invalid_booking"
	| "unknown_place"
	| "unknown_shipper"
	| "trip_already_started"
	| "unknown";

/** Thrown by a WaypointApi mutation. `message` is plain language, shown to users as is. */
export class ApiError extends Error {
	readonly code: ApiErrorCode;

	constructor(
		code: ApiErrorCode,
		message: string,
		options?: { cause?: unknown },
	) {
		super(message, options);
		this.name = "ApiError";
		this.code = code;
	}
}

export function isApiError(e: unknown): e is ApiError {
	return e instanceof ApiError;
}
