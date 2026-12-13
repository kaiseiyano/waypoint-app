import { render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal, flush, For, Loading, Show } from "solid-js";
import { describe, expect, it } from "vitest";
import { ApiError, ApiProvider, useApi, type WaypointApi } from "@/lib/api";
import {
	conventionalSchedule,
	demoDriver,
	hakusanWarehouse,
	peachesBooking,
	waypointSchedule,
} from "@/lib/api/fixtures";
import type {
	Booking,
	BookingInput,
	DriverSchedule,
	Warehouse,
	WarehouseInput,
} from "@/lib/domain";
import {
	useBooking,
	useBookings,
	useCreateBooking,
	useDriver,
	useSaveDriver,
	useSaveWarehouse,
	useSchedule,
	useWarehouses,
} from "./index";

const notFaked = async (): Promise<never> => {
	throw new Error("not faked");
};

const fakeApi: WaypointApi = {
	listBookings: async () => [
		{ id: "B-FAKE-2", cargo: "Pears", status: "scheduled" },
		{ id: "B-FAKE-1", cargo: "Apples", status: "unassigned" },
	],
	getBooking: notFaked,
	createBooking: notFaked,
	listWarehouses: async () => [],
	putWarehouse: notFaked,
	getDriver: async () => null,
	updateDriver: notFaked,
	getSchedule: notFaked,
};

function mount(
	api: WaypointApi,
	view: () => any,
	fallback = () => <p>loading</p>,
) {
	return render(() => (
		<ApiProvider api={api}>
			<Loading fallback={fallback()}>{view()}</Loading>
		</ApiProvider>
	));
}

/** A promise that settles when `signal` aborts, as a held long-poll does. */
const heldUntilAborted = (signal?: AbortSignal) =>
	new Promise<never>((_, reject) => {
		signal?.addEventListener("abort", () => reject(signal.reason), {
			once: true,
		});
	});

describe("api seam", () => {
	it("delivers the provided api's data to the DOM", async () => {
		function Ids() {
			const bookings = useBookings();
			return <For each={bookings()}>{(b) => <p>{b.id}</p>}</For>;
		}
		mount(fakeApi, () => <Ids />);
		flush();
		expect(await screen.findByText("B-FAKE-2")).toBeTruthy();
		expect(await screen.findByText("B-FAKE-1")).toBeTruthy();
	});

	it("throws outside a provider", () => {
		expect(() => createRoot(() => useApi())).toThrow(/ApiProvider/);
	});
});

describe("booking hooks", () => {
	it("useBooking fetches again when the id signal changes", async () => {
		const calls: string[] = [];
		const api: WaypointApi = {
			...fakeApi,
			getBooking: async (id) => {
				calls.push(id);
				return { ...peachesBooking, id } as Booking;
			},
		};
		const [id, setId] = createSignal("B-A");
		function Id() {
			const booking = useBooking(() => id());
			return <p>booking:{booking().id}</p>;
		}
		mount(api, () => <Id />);
		flush();
		expect(await screen.findByText("booking:B-A")).toBeTruthy();
		setId("B-B");
		flush();
		expect(await screen.findByText("booking:B-B")).toBeTruthy();
		expect(calls).toEqual(["B-A", "B-B"]);
	});

	it("useBooking stops polling a booking once it is planned", async () => {
		let calls = 0;
		const api: WaypointApi = {
			...fakeApi,
			getBooking: async () => {
				calls++;
				return peachesBooking as Booking;
			},
		};
		function Status() {
			const booking = useBooking(() => "B-0467");
			return <p>status:{booking().status}</p>;
		}
		mount(api, () => <Status />);
		flush();
		expect(await screen.findByText("status:scheduled")).toBeTruthy();
		await new Promise((r) => setTimeout(r, 30));
		expect(calls).toBe(1);
	});

	function grab<T>(api: WaypointApi, hook: () => T): T {
		let value!: T;
		function Grab() {
			value = hook();
			return null;
		}
		render(() => (
			<ApiProvider api={api}>
				<Grab />
			</ApiProvider>
		));
		flush();
		return value;
	}

	const input = { cargo: "Peaches" } as unknown as BookingInput;

	it("useCreateBooking passes the input and resolves to the summary", async () => {
		const seen: unknown[] = [];
		const create = grab(
			{
				...fakeApi,
				createBooking: async (i) => {
					seen.push(i);
					return { id: "B-NEW", cargo: "Peaches", status: "pending" };
				},
			},
			useCreateBooking,
		);
		expect(await create(input)).toEqual({
			id: "B-NEW",
			cargo: "Peaches",
			status: "pending",
		});
		expect(seen).toEqual([input]);
	});

	it("useCreateBooking rejects with the api's error unchanged", async () => {
		const error = new ApiError(
			"invalid_input",
			"Pallets must be a number above 0.",
			{
				status: 422,
				field: "/pallets",
			},
		);
		const create = grab(
			{
				...fakeApi,
				createBooking: async () => {
					throw error;
				},
			},
			useCreateBooking,
		);
		await expect(create(input)).rejects.toBe(error);
	});
});

describe("warehouse and driver hooks", () => {
	it("useSaveWarehouse saves, then refreshes the list without the fallback", async () => {
		let list: Warehouse[] = [];
		const puts: [string, WarehouseInput][] = [];
		const api: WaypointApi = {
			...fakeApi,
			listWarehouses: async () => list,
			putWarehouse: async (id, input) => {
				puts.push([id, input]);
				list = [{ ...input, warehouseId: id }];
				return "created";
			},
		};
		let save!: ReturnType<typeof useSaveWarehouse>;
		let fallbacks = 0;
		function View() {
			const warehouses = useWarehouses();
			save = useSaveWarehouse(warehouses);
			return (
				<p>
					warehouses:
					{warehouses()
						.map((w) => w.warehouseId)
						.join(",")}
				</p>
			);
		}
		mount(
			api,
			() => <View />,
			() => {
				fallbacks++;
				return <p>loading</p>;
			},
		);
		flush();
		expect(await screen.findByText("warehouses:")).toBeTruthy();
		const before = fallbacks;
		const { warehouseId, ...input } = hakusanWarehouse;
		expect(await save(warehouseId, input)).toBe("created");
		expect(puts).toEqual([["WH-hakusan", input]]);
		expect(await screen.findByText("warehouses:WH-hakusan")).toBeTruthy();
		expect(fallbacks).toBe(before);
	});

	it("useSaveDriver saves, then refreshes a driver who wasn't registered", async () => {
		let driver: typeof demoDriver | null = null;
		const api: WaypointApi = {
			...fakeApi,
			getDriver: async () => driver,
			updateDriver: async (d) => {
				driver = d as typeof demoDriver;
				return "created";
			},
		};
		let save!: ReturnType<typeof useSaveDriver>;
		function View() {
			const current = useDriver();
			save = useSaveDriver(current);
			return (
				<Show when={current()} fallback={<p>no driver</p>}>
					{(d) => <p>truck:{d().truckType}</p>}
				</Show>
			);
		}
		mount(api, () => <View />);
		flush();
		expect(await screen.findByText("no driver")).toBeTruthy();
		expect(await save(demoDriver)).toBe("created");
		expect(await screen.findByText("truck:dry")).toBeTruthy();
	});

	it("save actions reject with the api's error unchanged", async () => {
		const error = new ApiError("forbidden", "Driver account required.", {
			status: 403,
		});
		let save!: ReturnType<typeof useSaveDriver>;
		function Grab() {
			save = useSaveDriver(useDriver());
			return null;
		}
		render(() => (
			<ApiProvider
				api={{
					...fakeApi,
					updateDriver: async () => {
						throw error;
					},
				}}
			>
				<Grab />
			</ApiProvider>
		));
		flush();
		await expect(save(demoDriver)).rejects.toBe(error);
	});
});

describe("useSchedule", () => {
	it("shows each new revision and aborts the held request on unmount", async () => {
		const afters: (number | undefined)[] = [];
		let held: AbortSignal | undefined;
		const answers: DriverSchedule[] = [conventionalSchedule, waypointSchedule];
		const api: WaypointApi = {
			...fakeApi,
			getSchedule: async (opts) => {
				afters.push(opts?.after);
				const next = answers.shift();
				if (next) return next;
				held = opts?.signal;
				return heldUntilAborted(opts?.signal);
			},
		};
		function Revision() {
			const schedule = useSchedule();
			return <p>revision:{schedule().revision}</p>;
		}
		const { unmount } = mount(api, () => <Revision />);
		flush();
		expect(await screen.findByText("revision:7")).toBeTruthy();
		expect(afters).toEqual([undefined, 3, 7]);
		expect(held?.aborted).toBe(false);
		unmount();
		expect(held?.aborted).toBe(true);
	});

	it("asks again with the same revision after a 204", async () => {
		const afters: (number | undefined)[] = [];
		const answers: (DriverSchedule | null)[] = [
			conventionalSchedule,
			null,
			null,
			waypointSchedule,
		];
		const api: WaypointApi = {
			...fakeApi,
			getSchedule: async (opts) => {
				afters.push(opts?.after);
				if (answers.length) return answers.shift()!;
				return heldUntilAborted(opts?.signal);
			},
		};
		function Revision() {
			const schedule = useSchedule();
			return <p>revision:{schedule().revision}</p>;
		}
		mount(api, () => <Revision />);
		flush();
		expect(await screen.findByText("revision:7")).toBeTruthy();
		expect(afters).toEqual([undefined, 3, 3, 3, 7]);
	});
});
