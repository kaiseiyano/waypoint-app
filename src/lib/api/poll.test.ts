import { describe, expect, it, vi } from "vitest";
import type { DriverSchedule } from "@/lib/domain";
import { ApiError } from "./errors";
import { conventionalSchedule, waypointSchedule } from "./fixtures";
import {
	isRetryable,
	POLL_DELAYS_MS,
	pollWhile,
	RETRY_DELAYS_MS,
	sleep,
	watchSchedule,
	type Sleep,
} from "./poll";

/** A sleep that resolves at once and records how long it was asked to wait. */
function instantSleep() {
	const waits: number[] = [];
	const fn: Sleep = async (ms, signal) => {
		waits.push(ms);
		if (signal.aborted) throw signal.reason;
	};
	return { sleep: fn, waits };
}

const networkError = () =>
	new ApiError("network", "No connection.", { status: 0 });
const serverError = () =>
	new ApiError("storage_error", "Disk full.", { status: 500 });
const notFound = () => new ApiError("not_found", "Gone.", { status: 404 });
const forbidden = () => new ApiError("forbidden", "No.", { status: 403 });

/** A request that never answers until its signal aborts. */
const held = (signal: AbortSignal) =>
	new Promise<never>((_, reject) => {
		if (signal.aborted) reject(signal.reason);
		signal.addEventListener("abort", () => reject(signal.reason), {
			once: true,
		});
	});

async function collect<T>(stream: AsyncIterable<T>): Promise<T[]> {
	const out: T[] = [];
	for await (const v of stream) out.push(v);
	return out;
}

describe("isRetryable", () => {
	it("retries network and server failures only", () => {
		expect(isRetryable(networkError())).toBe(true);
		expect(isRetryable(serverError())).toBe(true);
		expect(isRetryable(notFound())).toBe(false);
		expect(isRetryable(forbidden())).toBe(false);
		expect(isRetryable(new Error("boom"))).toBe(false);
	});
});

describe("sleep", () => {
	it("rejects with the abort reason when aborted", async () => {
		const controller = new AbortController();
		const pending = sleep(10_000, controller.signal);
		controller.abort(new Error("stop"));
		await expect(pending).rejects.toThrow("stop");
	});
});

describe("pollWhile", () => {
	it("yields each result and stops after the first that isn't pending", async () => {
		const answers = ["pending", "pending", "pending", "scheduled", "never"];
		const fetch = vi.fn(async () => answers.shift()!);
		const { sleep, waits } = instantSleep();
		const values = await collect(
			pollWhile(fetch, (s) => s === "pending", { sleep }),
		);
		expect(values).toEqual(["pending", "pending", "pending", "scheduled"]);
		expect(fetch).toHaveBeenCalledTimes(4);
		expect(waits).toEqual(POLL_DELAYS_MS.slice(0, 3));
	});

	it("keeps the last delay once the list runs out", async () => {
		let n = 0;
		const { sleep, waits } = instantSleep();
		await collect(
			pollWhile(
				async () => ++n,
				(v) => v < 8,
				{ sleep, delaysMs: [1, 2, 3] },
			),
		);
		expect(waits).toEqual([1, 2, 3, 3, 3, 3, 3]);
	});

	it("fetches once when the first result is settled", async () => {
		const fetch = vi.fn(async () => "scheduled");
		expect(await collect(pollWhile(fetch, () => false))).toEqual(["scheduled"]);
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	it("throws the first failure, so the page shows it", async () => {
		const stream = pollWhile(
			async () => {
				throw networkError();
			},
			() => true,
		);
		await expect(collect(stream)).rejects.toMatchObject({ code: "network" });
	});

	it("retries network and server failures after the first result, with backoff", async () => {
		const answers: (() => string)[] = [
			() => "pending",
			() => {
				throw networkError();
			},
			() => {
				throw serverError();
			},
			() => "scheduled",
		];
		const { sleep, waits } = instantSleep();
		const values = await collect(
			pollWhile(
				async () => answers.shift()!(),
				(s) => s === "pending",
				{
					sleep,
				},
			),
		);
		expect(values).toEqual(["pending", "scheduled"]);
		expect(waits).toEqual([
			POLL_DELAYS_MS[0],
			RETRY_DELAYS_MS[0],
			RETRY_DELAYS_MS[1],
		]);
	});

	it("throws a failure that retrying can't fix", async () => {
		const answers: (() => string)[] = [
			() => "pending",
			() => {
				throw notFound();
			},
		];
		const { sleep } = instantSleep();
		await expect(
			collect(
				pollWhile(
					async () => answers.shift()!(),
					() => true,
					{ sleep },
				),
			),
		).rejects.toMatchObject({ status: 404 });
	});

	it("aborts the request in flight when the consumer stops", async () => {
		let signal: AbortSignal | undefined;
		let calls = 0;
		const it = pollWhile(
			async (s) => {
				if (calls++ === 0) return "pending";
				signal = s;
				return held(s);
			},
			() => true,
			instantSleep(),
		)[Symbol.asyncIterator]();
		expect(await it.next()).toEqual({ done: false, value: "pending" });
		const next = it.next();
		await vi.waitFor(() => expect(signal).toBeDefined());
		expect(signal!.aborted).toBe(false);
		expect(await it.return!()).toEqual({ done: true, value: undefined });
		expect(signal!.aborted).toBe(true);
		// The pending next() finishes quietly rather than with the abort error.
		await expect(next).resolves.toMatchObject({ done: true });
	});
});

describe("watchSchedule", () => {
	function api(answers: (() => DriverSchedule | null)[]) {
		const afters: (number | undefined)[] = [];
		let signal: AbortSignal | undefined;
		const getSchedule = vi.fn(
			async (opts?: { after?: number; signal?: AbortSignal }) => {
				afters.push(opts?.after);
				signal = opts?.signal;
				const answer = answers.shift();
				return answer ? answer() : held(opts!.signal!);
			},
		);
		return { api: { getSchedule }, afters, signal: () => signal };
	}

	async function take<T>(it: AsyncIterator<T>, n: number): Promise<T[]> {
		const out: T[] = [];
		for (let i = 0; i < n; i++) {
			const r = await it.next();
			if (r.done) break;
			out.push(r.value);
		}
		return out;
	}

	it("yields the snapshot, then each new revision, asking after the last one", async () => {
		const a = api([
			() => conventionalSchedule,
			() => null,
			() => null,
			() => waypointSchedule,
		]);
		const it = watchSchedule(a.api, instantSleep())[Symbol.asyncIterator]();
		expect((await take(it, 2)).map((s) => s.revision)).toEqual([3, 7]);
		// A 204 (null) asks again with the same revision.
		expect(a.afters).toEqual([undefined, 3, 3, 3]);
		await it.return!();
	});

	it("throws when the first request fails", async () => {
		const a = api([
			() => {
				throw networkError();
			},
		]);
		await expect(
			collect(watchSchedule(a.api, instantSleep())),
		).rejects.toMatchObject({ code: "network" });
	});

	it("keeps the last snapshot through network and server failures, retrying with backoff", async () => {
		const a = api([
			() => conventionalSchedule,
			() => {
				throw networkError();
			},
			() => {
				throw serverError();
			},
			() => waypointSchedule,
		]);
		const { sleep, waits } = instantSleep();
		const it = watchSchedule(a.api, { sleep })[Symbol.asyncIterator]();
		expect((await take(it, 2)).map((s) => s.revision)).toEqual([3, 7]);
		expect(waits).toEqual([RETRY_DELAYS_MS[0], RETRY_DELAYS_MS[1]]);
		expect(a.afters).toEqual([undefined, 3, 3, 3]);
		await it.return!();
	});

	it("throws an access error even after the first snapshot", async () => {
		const a = api([
			() => conventionalSchedule,
			() => {
				throw forbidden();
			},
		]);
		await expect(
			collect(watchSchedule(a.api, instantSleep())),
		).rejects.toMatchObject({ status: 403 });
	});

	it("aborts the held long-poll when the consumer stops", async () => {
		const a = api([() => waypointSchedule]);
		const it = watchSchedule(a.api, instantSleep())[Symbol.asyncIterator]();
		await it.next();
		const next = it.next();
		await vi.waitFor(() => expect(a.afters).toEqual([undefined, 7]));
		expect(a.signal()!.aborted).toBe(false);
		await it.return!();
		expect(a.signal()!.aborted).toBe(true);
		await expect(next).resolves.toMatchObject({ done: true });
	});
});
