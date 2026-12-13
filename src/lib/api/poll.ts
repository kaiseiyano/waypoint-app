// Streams for async memos: `createMemo(() => from(pollWhile(...)))`. Each is a hand-built
// AsyncIterable whose return() aborts the request in flight. A native async generator's
// return() would wait for its pending await, so a closed schedule long-poll would keep
// its connection open for up to 25 seconds.
import type { DriverSchedule } from "@/lib/domain";
import { isApiError } from "./errors";
import type { WaypointApi } from "./types";

export type Sleep = (ms: number, signal: AbortSignal) => Promise<void>;

/** Between polls of a pending booking: 1, 2, 4, 8, then every 15 seconds. */
export const POLL_DELAYS_MS: readonly number[] = [
	1000, 2000, 4000, 8000, 15000,
];
/** Between retries after a failed request: 1 second, doubling up to 30. */
export const RETRY_DELAYS_MS: readonly number[] = [
	1000, 2000, 4000, 8000, 16000, 30000,
];

export const sleep: Sleep = (ms, signal) =>
	new Promise((resolve, reject) => {
		if (signal.aborted) return reject(signal.reason);
		const timer = setTimeout(() => {
			signal.removeEventListener("abort", onAbort);
			resolve();
		}, ms);
		const onAbort = () => {
			clearTimeout(timer);
			reject(signal.reason);
		};
		signal.addEventListener("abort", onAbort, { once: true });
	});

const delayAt = (delays: readonly number[], attempt: number) =>
	delays[Math.min(attempt, delays.length - 1)];

/**
 * Worth retrying: the request never got an answer (network), or the server failed (5xx).
 * A 4xx (no account, wrong role, no such record, bad request) will fail the same way again.
 */
export function isRetryable(e: unknown): boolean {
	return isApiError(e) && (e.status === 0 || e.status >= 500);
}

/**
 * Runs `body` with a signal that aborts when the consumer stops. The body must return
 * (not throw) once the signal has aborted.
 */
function abortable<T>(
	body: (signal: AbortSignal) => AsyncGenerator<T, void, undefined>,
): AsyncIterable<T> {
	return {
		[Symbol.asyncIterator]() {
			const controller = new AbortController();
			const gen = body(controller.signal);
			return {
				next: () => gen.next(),
				return: async () => {
					controller.abort();
					// Lets the body see the abort and finish; nobody waits for it.
					gen.return(undefined).catch(() => {});
					return { done: true, value: undefined };
				},
			};
		},
	};
}

export interface StreamOptions {
	/** Injected in tests. */
	sleep?: Sleep;
}

/**
 * Yields `fetch()`'s result, then fetches again after a growing delay for as long as
 * `isPending(result)` holds, and ends after the first result that isn't pending.
 * The first failure is thrown; later ones are retried while retryable.
 */
export function pollWhile<T>(
	fetch: (signal: AbortSignal) => Promise<T>,
	isPending: (value: T) => boolean,
	options?: StreamOptions & { delaysMs?: readonly number[] },
): AsyncIterable<T> {
	const wait = options?.sleep ?? sleep;
	const delays = options?.delaysMs ?? POLL_DELAYS_MS;
	return abortable(async function* (signal) {
		let polls = 0;
		let failures = 0;
		let seen = false;
		try {
			while (true) {
				let value: T;
				try {
					value = await fetch(signal);
					failures = 0;
				} catch (e) {
					if (signal.aborted) return;
					if (!seen || !isRetryable(e)) throw e;
					await wait(delayAt(RETRY_DELAYS_MS, failures++), signal);
					continue;
				}
				seen = true;
				yield value;
				if (!isPending(value)) return;
				await wait(delayAt(delays, polls++), signal);
			}
		} catch (e) {
			if (signal.aborted) return;
			throw e;
		}
	});
}

/**
 * The driver's schedule, live: the current snapshot at once, then every new one. Long-polls
 * `getSchedule` with the last revision; a 204 (null) asks again with the same revision.
 * Fails if the first request fails; after that, network and server errors are retried
 * with backoff while the last snapshot stays on screen.
 */
export function watchSchedule(
	api: Pick<WaypointApi, "getSchedule">,
	options?: StreamOptions,
): AsyncIterable<DriverSchedule> {
	const wait = options?.sleep ?? sleep;
	return abortable(async function* (signal) {
		let revision: number | undefined;
		let failures = 0;
		try {
			while (true) {
				let next: DriverSchedule | null;
				try {
					next = await api.getSchedule({ after: revision, signal });
					failures = 0;
				} catch (e) {
					if (signal.aborted) return;
					if (revision === undefined || !isRetryable(e)) throw e;
					await wait(delayAt(RETRY_DELAYS_MS, failures++), signal);
					continue;
				}
				if (next === null) continue;
				revision = next.revision;
				yield next;
			}
		} catch (e) {
			if (signal.aborted) return;
			throw e;
		}
	});
}
