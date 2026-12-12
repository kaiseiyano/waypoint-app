import type { Session } from "@/lib/domain";
import type { AuthClient } from "./types";

/** Demo session with every role. ids match the simulated fixtures (T-112's driver, the chat thread). */
export const demoSession: Session = {
	userId: "U-demo",
	displayName: "Demo user",
	org: "Demo carrier",
	roles: ["dispatcher", "shipper", "driver"],
	driverId: "D-01",
	shipperId: "S-01",
};

/** In-memory AuthClient with fixed latency. `setSession` is for tests and demo tooling, not part of the interface. */
export function createMockAuth(
	initial: Session | null = demoSession,
	options?: { latencyMs?: number },
): AuthClient & { setSession(s: Session | null): void } {
	const latencyMs = options?.latencyMs ?? 100;
	let current: Session | null = initial ? structuredClone(initial) : null;
	const subscribers = new Set<() => void>();

	const notify = () => {
		for (const cb of subscribers) cb();
	};
	const setSession = (s: Session | null) => {
		current = s ? structuredClone(s) : null;
		notify();
	};

	return {
		session: () =>
			new Promise<Session | null>((resolve) => {
				setTimeout(
					() => resolve(current ? structuredClone(current) : null),
					latencyMs,
				);
			}),
		onChange: (callback) => {
			subscribers.add(callback);
			return () => {
				subscribers.delete(callback);
			};
		},
		signOut: async () => setSession(null),
		setSession,
	};
}
