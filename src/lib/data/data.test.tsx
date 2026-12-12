import { render, screen } from "@solidjs/testing-library";
import { createRoot, flush, Loading, For } from "solid-js";
import { describe, expect, it } from "vitest";
import { ApiProvider, useApi, type WaypointApi } from "@/lib/api";
import { useTrips } from "./index";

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
