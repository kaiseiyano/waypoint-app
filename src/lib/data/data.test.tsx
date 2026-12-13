import { render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal, flush, Loading, For } from "solid-js";
import { describe, expect, it } from "vitest";
import { ApiError, ApiProvider, useApi, type WaypointApi } from "@/lib/api";
import type {
	Booking,
	BookingInput,
	Place,
	Trip,
	TripUpdate,
} from "@/lib/domain";
import {
	useBookings,
	useCreateBooking,
	usePlaces,
	useCurrentTrip,
	useStartTrip,
	useStops,
	useTripUpdates,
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
	startTrip: async () => {
		throw new Error("not faked");
	},
	listTripUpdates: async () => [],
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

describe("trip hooks", () => {
	it("useTripUpdates refetches when the trip id signal changes", async () => {
		const calls: string[] = [];
		const api: WaypointApi = {
			...fakeApi,
			listTripUpdates: async (id) => {
				calls.push(id);
				return [{ id: `update-of-${id}` }] as unknown as TripUpdate[];
			},
		};
		const [tripId, setTripId] = createSignal("T-A");
		function Ids() {
			const updates = useTripUpdates(() => tripId());
			return <For each={updates()}>{(u) => <p>{u.id}</p>}</For>;
		}
		render(() => (
			<ApiProvider api={api}>
				<Loading fallback={<p>loading</p>}>
					<Ids />
				</Loading>
			</ApiProvider>
		));
		flush();
		expect(await screen.findByText("update-of-T-A")).toBeTruthy();
		setTripId("T-B");
		flush();
		expect(await screen.findByText("update-of-T-B")).toBeTruthy();
		expect(calls).toEqual(["T-A", "T-B"]);
	});

	it("useStartTrip starts the trip and refreshes the current trip without the fallback", async () => {
		let status = "proposed";
		const started: string[] = [];
		const api: WaypointApi = {
			...fakeApi,
			getCurrentTrip: async () => ({ id: "T-X", status }) as unknown as Trip,
			startTrip: async (id) => {
				started.push(id);
				status = "en_route";
				return { id, status } as unknown as Trip;
			},
		};
		let start!: ReturnType<typeof useStartTrip>;
		let fallbackShown = 0;
		function Fallback() {
			fallbackShown++;
			return <p>loading</p>;
		}
		function View() {
			const current = useCurrentTrip(() => "D-01");
			start = useStartTrip(current);
			return <p>status:{current()?.status}</p>;
		}
		render(() => (
			<ApiProvider api={api}>
				<Loading fallback={<Fallback />}>
					<View />
				</Loading>
			</ApiProvider>
		));
		flush();
		expect(await screen.findByText("status:proposed")).toBeTruthy();
		const shownBefore = fallbackShown;
		const trip = await start("T-X");
		expect(trip.status).toBe("en_route");
		expect(started).toEqual(["T-X"]);
		expect(await screen.findByText("status:en_route")).toBeTruthy();
		expect(fallbackShown).toBe(shownBefore);
		expect(screen.queryByText("loading")).toBeNull();
	});

	it("useStartTrip rejects with the api's error unchanged", async () => {
		const error = new ApiError("trip_already_started", "Already started.");
		const api: WaypointApi = {
			...fakeApi,
			startTrip: async () => {
				throw error;
			},
		};
		let start!: ReturnType<typeof useStartTrip>;
		function Grab() {
			start = useStartTrip(useCurrentTrip(() => "D-01"));
			return null;
		}
		render(() => (
			<ApiProvider api={api}>
				<Grab />
			</ApiProvider>
		));
		flush();
		await expect(start("T-X")).rejects.toBe(error);
	});
});
