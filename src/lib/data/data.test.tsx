import { render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal, flush, Loading, For } from "solid-js";
import { describe, expect, it } from "vitest";
import { ApiError, ApiProvider, useApi, type WaypointApi } from "@/lib/api";
import type { Booking, BookingInput, Place } from "@/lib/domain";
import {
	useBookings,
	useCreateBooking,
	usePlaces,
	useStops,
	useTrips,
} from "./index";

const fakeTrip = (id: string) =>
	({ id, driverId: "D-X" }) as unknown as Awaited<
		ReturnType<WaypointApi["getTrip"]>
	>;

const fakeApi: WaypointApi = {
	listTrips: async () => [fakeTrip("T-FAKE-1"), fakeTrip("T-FAKE-2")],
	getTrip: async (id) => fakeTrip(id),
	getCurrentTrip: async () => null,
	listStops: async () => [],
	listPlaces: async () => [],
	listBookings: async () => [],
	createBooking: async () => {
		throw new Error("not faked");
	},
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
});

const fakeBooking = (id: string) => ({ id }) as unknown as Booking;
const fakeInput = { cargo: "Peaches" } as unknown as BookingInput;

describe("booking hooks", () => {
	it("usePlaces renders places", async () => {
		const api: WaypointApi = {
			...fakeApi,
			listPlaces: async () =>
				[{ id: "P-A", name: "Place A" }] as unknown as Place[],
		};
		function Names() {
			const places = usePlaces();
			return <For each={places()}>{(p) => <p>{p.name}</p>}</For>;
		}
		render(() => (
			<ApiProvider api={api}>
				<Loading fallback={<p>loading</p>}>
					<Names />
				</Loading>
			</ApiProvider>
		));
		flush();
		expect(await screen.findByText("Place A")).toBeTruthy();
	});

	it("useBookings refetches when the shipper id signal changes", async () => {
		const calls: string[] = [];
		const api: WaypointApi = {
			...fakeApi,
			listBookings: async (id) => {
				calls.push(id);
				return [fakeBooking(`booking-of-${id}`)];
			},
		};
		const [shipperId, setShipperId] = createSignal("S-A");
		function Ids() {
			const bookings = useBookings(() => shipperId());
			return <For each={bookings()}>{(b) => <p>{b.id}</p>}</For>;
		}
		render(() => (
			<ApiProvider api={api}>
				<Loading fallback={<p>loading</p>}>
					<Ids />
				</Loading>
			</ApiProvider>
		));
		flush();
		expect(await screen.findByText("booking-of-S-A")).toBeTruthy();
		setShipperId("S-B");
		flush();
		expect(await screen.findByText("booking-of-S-B")).toBeTruthy();
		expect(calls).toEqual(["S-A", "S-B"]);
	});

	function setupCreate(api: WaypointApi) {
		let create!: ReturnType<typeof useCreateBooking>;
		function Grab() {
			create = useCreateBooking();
			return null;
		}
		render(() => (
			<ApiProvider api={api}>
				<Grab />
			</ApiProvider>
		));
		flush();
		return create;
	}

	it("useCreateBooking passes its arguments and resolves to the booking", async () => {
		const seen: unknown[] = [];
		const create = setupCreate({
			...fakeApi,
			createBooking: async (shipperId, input) => {
				seen.push(shipperId, input);
				return fakeBooking("B-NEW");
			},
		});
		const booking = await create("S-01", fakeInput);
		expect(booking.id).toBe("B-NEW");
		expect(seen).toEqual(["S-01", fakeInput]);
	});

	it("useCreateBooking rejects with the api's error unchanged", async () => {
		const error = new ApiError("invalid_booking", "Say what you're sending.");
		const create = setupCreate({
			...fakeApi,
			createBooking: async () => {
				throw error;
			},
		});
		await expect(create("S-01", fakeInput)).rejects.toBe(error);
	});
});
