import { defaultFixtures } from "./fixtures";
import { createMockApi } from "./mock";
import type { WaypointApi } from "./types";

// THIS IS THE ONE LINE TO CHANGE when a real backend arrives.
export function createApi(): WaypointApi {
	return createMockApi(defaultFixtures);
}

export type { WaypointApi } from "./types";
export { ApiError, isApiError, NotFoundError } from "./errors";
export type { ApiErrorCode } from "./errors";
export { ApiProvider, useApi } from "./context";
