import { render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal, flush, Loading, For } from "solid-js";
import { describe, expect, it } from "vitest";
import { ApiProvider, useApi, type WaypointApi } from "@/lib/api";
import { useMessages, useStops, useTrips } from "./index";

const fakeTrip = (id: string) =>
	({ id, driverId: "D-X" }) as unknown as Awaited<
		ReturnType<WaypointApi["getTrip"]>
	>;

const fakeApi: WaypointApi = {
	listTrips: async () => [fakeTrip("T-FAKE-1"), fakeTrip("T-FAKE-2")],
	getTrip: async (id) => fakeTrip(id),
	getCurrentTrip: async () => null,
	listStops: async () => [],
	listMessages: async () => [],
};

function TripIds() {
	const trips = useTrips();
	return <For each={trips()}>{(t) => <p>{t.id}</p>}</For>;
}

describe("api seam", () => {
	it("delivers the provided api's data to the DOM", async () => {
		render(() => (
			<ApiProvider api={fakeApi}>
				<Loading fallback={<p>loading</p>}>
					<TripIds />
				</Loading>
			</ApiProvider>
		));
		flush();
		expect(await screen.findByText("T-FAKE-1")).toBeTruthy();
		expect(await screen.findByText("T-FAKE-2")).toBeTruthy();
	});

	it("throws outside a provider", () => {
		expect(() => createRoot(() => useApi())).toThrow(/ApiProvider/);
	});
});

describe("hooks follow their accessor", () => {
	it("useStops refetches when the trip id signal changes", async () => {
		const calls: string[] = [];
		const api: WaypointApi = {
			...fakeApi,
			listStops: async (tripId) => {
				calls.push(tripId);
				return [{ id: `stop-of-${tripId}` }] as unknown as Awaited<
					ReturnType<WaypointApi["listStops"]>
				>;
			},
		};
		const [tripId, setTripId] = createSignal("T-A");
		function StopIds() {
			const stops = useStops(() => tripId());
			return <For each={stops()}>{(s) => <p>{s.id}</p>}</For>;
		}
		render(() => (
			<ApiProvider api={api}>
				<Loading fallback={<p>loading</p>}>
					<StopIds />
				</Loading>
			</ApiProvider>
		));
		flush();
		expect(await screen.findByText("stop-of-T-A")).toBeTruthy();
		setTripId("T-B");
		flush();
		expect(await screen.findByText("stop-of-T-B")).toBeTruthy();
		expect(screen.queryByText("stop-of-T-A")).toBeNull();
		expect(calls).toEqual(["T-A", "T-B"]);
	});

	it("useMessages refetches when the shipper id signal changes", async () => {
		const calls: string[] = [];
		const api: WaypointApi = {
			...fakeApi,
			listMessages: async (shipperId) => {
				calls.push(shipperId);
				return [{ id: `msg-of-${shipperId}` }] as unknown as Awaited<
					ReturnType<WaypointApi["listMessages"]>
				>;
			},
		};
		const [shipperId, setShipperId] = createSignal("S-A");
		function MessageIds() {
			const messages = useMessages(() => shipperId());
			return <For each={messages()}>{(m) => <p>{m.id}</p>}</For>;
		}
		render(() => (
			<ApiProvider api={api}>
				<Loading fallback={<p>loading</p>}>
					<MessageIds />
				</Loading>
			</ApiProvider>
		));
		flush();
		expect(await screen.findByText("msg-of-S-A")).toBeTruthy();
		setShipperId("S-B");
		flush();
		expect(await screen.findByText("msg-of-S-B")).toBeTruthy();
		expect(calls).toEqual(["S-A", "S-B"]);
	});
});
