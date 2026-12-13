/**
 * Codes the app may branch on. The backend's `ApiError.code` is a stable string and
 * new codes can appear, so any string is accepted. "network" is the app's own: the
 * request never reached the server.
 */
export type ApiErrorCode =
	| "unauthorized"
	| "forbidden"
	| "not_found"
	| "invalid_input"
	| "invalid_request"
	| "storage_error"
	| "network"
	| (string & {});

/**
 * Thrown by every WaypointApi call that fails: the backend's `{ code, message, field? }`
 * body, plus the HTTP status (0 when the request never got a response).
 * `message` is shown to users as is.
 */
export class ApiError extends Error {
	readonly code: ApiErrorCode;
	readonly status: number;
	/** JSON pointer to the invalid field, e.g. "/dimensionsCm/length". */
	readonly field?: string;

	constructor(
		code: ApiErrorCode,
		message: string,
		options?: { status?: number; field?: string; cause?: unknown },
	) {
		super(message, { cause: options?.cause });
		this.name = "ApiError";
		this.code = code;
		this.status = options?.status ?? 0;
		if (options?.field !== undefined) this.field = options.field;
	}
}

/** A 404: no such record for this account. */
export class NotFoundError extends ApiError {
	constructor(kind: string, id: string) {
		super("not_found", `${kind} ${id} not found.`, { status: 404 });
		this.name = "NotFoundError";
	}
}

export function isApiError(e: unknown): e is ApiError {
	return e instanceof ApiError;
}

/** True for a missing or unrecognised token (401) or the wrong role (403). */
export function isAccessError(e: unknown): e is ApiError {
	return isApiError(e) && (e.status === 401 || e.status === 403);
}
