import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@solidjs/testing-library";
import { createRouter, memoryHistory } from "@solidjs/router";
import { Errored, flush, Loading } from "solid-js";
import { captureArtifact, expectNoDiagnostics } from "@solidjs/diagnostics";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "solid-sonner";
import { Toaster } from "@/components/ui/sonner";
import { AuthError } from "@/lib/auth/errors";
import { AppProviders } from "@/components/AppProviders";
import {
	conventionalSchedule,
	defaultFixtures,
	waypointSchedule,
} from "@/lib/api/fixtures";
import { callerFromSession, type WaypointApi } from "@/lib/api";
import { createMockApi } from "@/lib/api/mock";
import {
	createMockAuth,
	demoDriverSession,
	demoShipperSession,
	newGoogleUserSession,
} from "@/lib/auth/mock";
import { PROFILE_NAME_MAX, PROFILE_ORG_MAX } from "@/lib/constants";
import type { DriverSchedule, Session } from "@/lib/domain";
import { planPriceWithPeriodText } from "@/lib/plan";
import { Router as AppRouter } from "@/router";
import { fake, resetFakeMaplibre } from "@/test/fake-maplibre";

// jsdom has no WebGL: keep real MapLibre and deck.gl out of the page tests.
vi.mock(
	"maplibre-gl",
	async () => (await import("@/test/fake-maplibre")).maplibreModule,
);
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock(
	"@deck.gl/mapbox",
	async () => (await import("@/test/fake-maplibre")).deckMapboxModule,
);
vi.mock("@/lib/map-layers", () => ({ buildTripLayers: () => [] }));

/**
 * The mock API as the app builds it without VITE_API_URL: the caller comes from the
 * session. Planning is instant, and a held schedule request waits until the test ends.
 */
function mockApiFor(auth: { session: () => Promise<Session | null> }) {
	return createMockApi(defaultFixtures, {
		latencyMs: 0,
		planningMs: 0,
		longPollMs: 60_000,
		caller: async () => callerFromSession(await auth.session()),
	});
}

/** The demo driver's mock API with its schedule calls replaced. */
function driverApi(getSchedule: WaypointApi["getSchedule"]): WaypointApi {
	return {
		...mockApiFor({ session: async () => demoDriverSession }),
		getSchedule,
	};
}

/**
 * Answers each schedule request with the next of `answers` (after the first, 30 ms
 * later, as a long-poll would), then holds until aborted.
 */
function scheduleAnswers(
	...answers: DriverSchedule[]
): WaypointApi["getSchedule"] {
	let calls = 0;
	return async (opts) => {
		if (calls++ > 0) await new Promise((r) => setTimeout(r, 30));
		const next = answers.shift();
		if (next) return next;
		return new Promise<never>((_, reject) =>
			opts?.signal?.addEventListener(
				"abort",
				() => reject(opts.signal!.reason),
				{
					once: true,
				},
			),
		);
	};
}

const SESSION_REJECTED =
	"We couldn't verify your session. Sign out and sign in again.";

// Same route tree as the app, but on an in-memory history.
function renderAt(
	url: string,
	opts: {
		api?: WaypointApi;
		/** `null` starts signed out. Defaults to the demo shipper. */
		session?: Session | null;
		googleSession?: Session;
		/** Receives the mock auth client, e.g. to spy on it. */
		patchAuth?: (auth: ReturnType<typeof createMockAuth>) => void;
	} = {},
) {
	const auth = createMockAuth(
		opts.session === undefined ? demoShipperSession : opts.session,
		{ latencyMs: 0, googleSession: opts.googleSession },
	);
	opts.patchAuth?.(auth);
	const api = opts.api ?? mockApiFor(auth);
	const Router = createRouter({
		...AppRouter.config,
		history: memoryHistory(url),
	});
	render(() => (
		<AppProviders api={api} auth={auth}>
			<Toaster />
			<Router>
				{(props) => (
					<Errored fallback={(err) => <p>error: {String(err())}</p>}>
						<Loading fallback={<p>loading</p>}>{props.children}</Loading>
					</Errored>
				)}
			</Router>
		</AppProviders>
	));
	flush();
}

beforeEach(() => {
	resetFakeMaplibre();
});
// Toasts live in solid-sonner's global state, and a new Toaster replays the active ones:
// dismiss them so one test's toast never shows in the next.
afterEach(() => {
	toast.dismiss();
});

describe("routes", () => {
	it("/shipper shows its label, the session and its nav", async () => {
		renderAt("/shipper");
		expect(
			await screen.findByRole("heading", { name: "Your bookings" }),
		).toBeTruthy();
		expect(screen.getByText("Shipper")).toBeTruthy();
		expect(
			screen.getByRole("button", {
				name: `Account menu, ${demoShipperSession.displayName}`,
			}),
		).toBeTruthy();
		const nav = screen.getByRole("navigation", { name: "Shipper" });
		expect(
			within(nav)
				.getAllByRole("link")
				.map((a) => [a.textContent, a.getAttribute("href")]),
		).toEqual([
			["Your bookings", "/shipper"],
			["Book a load", "/shipper/new"],
			["Warehouses", "/shipper/warehouses"],
		]);
	});

	it("/driver shows its label, the session and its nav", async () => {
		renderAt("/driver", { session: demoDriverSession });
		expect(
			await screen.findByRole("heading", { name: "Your schedule" }),
		).toBeTruthy();
		expect(await screen.findByText("T-112")).toBeTruthy();
		expect(screen.getByText("Driver")).toBeTruthy();
		expect(
			screen.getByRole("button", {
				name: `Account menu, ${demoDriverSession.displayName}`,
			}),
		).toBeTruthy();
		const nav = screen.getByRole("navigation", { name: "Driver" });
		expect(
			within(nav)
				.getAllByRole("link")
				.map((a) => [a.textContent, a.getAttribute("href")]),
		).toEqual([
			["Schedule", "/driver"],
			["Truck & shifts", "/driver/profile"],
		]);
	});

	it("/driver asks the user to sign in again on a 401, with no map", async () => {
		renderAt("/driver", {
			session: demoDriverSession,
			api: mockApiFor({ session: async () => null }),
		});
		expect(await screen.findByText(SESSION_REJECTED)).toBeTruthy();
		expect(screen.queryByRole("region", { name: "Route map" })).toBeNull();
		expect(fake.instances).toHaveLength(0);
	});

	it("/shipper asks the user to sign in again on a 401", async () => {
		renderAt("/shipper", { api: mockApiFor({ session: async () => null }) });
		expect(await screen.findByText(SESSION_REJECTED)).toBeTruthy();
	});

	it("/shipper works without an admin link and starts with no bookings", async () => {
		renderAt("/shipper", {
			session: { ...demoShipperSession, shipperId: undefined },
		});
		expect(await screen.findByText("No bookings yet.")).toBeTruthy();
	});

	it("a shipper opening /driver is told it is for drivers", async () => {
		renderAt("/driver", { session: demoShipperSession });
		expect(await screen.findByText("This page is for drivers.")).toBeTruthy();
		expect(screen.getByText("You're signed in as a shipper.")).toBeTruthy();
		expect(
			screen
				.getByRole("link", { name: "Go to your page" })
				.getAttribute("href"),
		).toBe("/shipper");
		expect(screen.queryByText("T-112")).toBeNull();
	});

	it("a driver opening /shipper is told it is for shippers", async () => {
		renderAt("/shipper", { session: demoDriverSession });
		expect(await screen.findByText("This page is for shippers.")).toBeTruthy();
		expect(screen.getByText("You're signed in as a driver.")).toBeTruthy();
		expect(
			screen
				.getByRole("link", { name: "Go to your page" })
				.getAttribute("href"),
		).toBe("/driver");
		expect(screen.queryByRole("heading", { name: "Your bookings" })).toBeNull();
	});
});

describe("driver page", () => {
	it("shows the trip, the route map with its legend, and the stops", async () => {
		renderAt("/driver", { session: demoDriverSession });
		const summary = await screen.findByRole("region", { name: "Trip T-112" });
		expect(summary).toHaveTextContent("Kanazawa depot → Niigata market");
		expect(within(summary).getByText("Waypoint")).toBeTruthy();
		expect(within(summary).getByText("Dry")).toBeTruthy();

		const route = screen.getByRole("region", { name: "Route" });
		const map = within(route).getByRole("region", { name: "Route map" });
		const described = document.getElementById(
			map.getAttribute("aria-describedby")!,
		);
		expect(described?.textContent).toBe(
			"4 stops, Kanazawa depot to Niigata market, 2 on the way.",
		);
		const legend = within(route).getByRole("list", { name: "Map key" });
		expect(within(legend).getByText("Stop on the way")).toBeTruthy();

		const stops = screen.getByRole("region", { name: "Stops" });
		const items = Array.from(stops.querySelector("ol")!.children);
		const names = [
			"Kanazawa depot",
			"Hakusan base",
			"Nagaoka",
			"Niigata market",
		];
		expect(items).toHaveLength(4);
		items.forEach((item, i) => expect(item).toHaveTextContent(names[i]!));
		await waitFor(() => expect(fake.instances).toHaveLength(1));
		// No set-up prompt: the demo driver has a truck and shifts.
		expect(screen.queryByText("Set up your truck and shifts")).toBeNull();
	});

	it("reads in the order summary, map, stops", async () => {
		renderAt("/driver", { session: demoDriverSession });
		const nodes = [
			await screen.findByRole("region", { name: "Trip T-112" }),
			screen.getByRole("region", { name: "Route" }),
			screen.getByRole("region", { name: "Stops" }),
		];
		for (let i = 0; i < nodes.length - 1; i++) {
			expect(
				nodes[i]!.compareDocumentPosition(nodes[i + 1]!) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy();
		}
	});

	it("asks a driver with no truck yet to set one up, and shows no trips", async () => {
		renderAt("/driver", {
			session: { ...demoDriverSession, driverId: undefined },
		});
		expect(
			await screen.findByRole("heading", {
				name: "Set up your truck and shifts",
			}),
		).toBeTruthy();
		expect(
			screen.getByRole("link", { name: "Add your truck and shifts" }),
		).toHaveAttribute("href", "/driver/profile");
		expect(screen.getByText("No trips planned yet.")).toBeTruthy();
		expect(fake.instances).toHaveLength(0);
	});

	it("lets the driver pick between trips", async () => {
		renderAt("/driver", {
			session: demoDriverSession,
			api: driverApi(
				scheduleAnswers({
					revision: 9,
					trips: [...waypointSchedule.trips, ...conventionalSchedule.trips],
				}),
			),
		});
		const picker = await screen.findByRole("navigation", { name: "Trips" });
		const buttons = within(picker).getAllByRole("button");
		expect(buttons.map((b) => b.textContent)).toEqual([
			"T-112 · 15:00",
			"T-107 · 14:00",
		]);
		expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
		fireEvent.click(buttons[1]!);
		flush();
		expect(
			await screen.findByRole("region", { name: "Trip T-107" }),
		).toHaveTextContent("Direct");
		expect(buttons[1]).toHaveAttribute("aria-pressed", "true");
		expect(buttons[0]).toHaveAttribute("aria-pressed", "false");
	});

	it("shows a new revision as it arrives, with a toast", async () => {
		renderAt("/driver", {
			session: demoDriverSession,
			api: driverApi(scheduleAnswers(conventionalSchedule, waypointSchedule)),
		});
		expect(await screen.findByText("Your schedule changed.")).toBeTruthy();
		expect(screen.getByRole("region", { name: "Trip T-112" })).toBeTruthy();
		expect(screen.queryByRole("region", { name: "Trip T-107" })).toBeNull();
	});

	it("shows no toast for the first schedule", async () => {
		renderAt("/driver", { session: demoDriverSession });
		await screen.findByRole("region", { name: "Trip T-112" });
		await new Promise((r) => setTimeout(r, 20));
		expect(screen.queryByText("Your schedule changed.")).toBeNull();
	});

	it("shows the error state and no map when the schedule fails to load", async () => {
		renderAt("/driver", {
			session: demoDriverSession,
			api: driverApi(async () => {
				throw new Error("Schedule is unavailable.");
			}),
		});
		expect(await screen.findByText("Schedule is unavailable.")).toBeTruthy();
		expect(screen.queryByRole("region", { name: "Route map" })).toBeNull();
		expect(fake.instances).toHaveLength(0);
	});

	it("/driver/profile saves a new driver's truck and shift, then shows the schedule", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-12-12T03:00:00Z")); // 12:00 JST
		try {
			renderAt("/driver/profile", {
				session: { ...demoDriverSession, driverId: "D-09" },
			});
			const capacity = await screen.findByLabelText("Capacity in pallets");
			fireEvent.click(screen.getByRole("radio", { name: /Chilled/ }));
			fireEvent.input(capacity, { target: { value: "10" } });
			flush();
			fireEvent.input(screen.getByLabelText("Starts"), {
				target: { value: "2026-12-12T13:00" },
			});
			fireEvent.input(screen.getByLabelText("Ends"), {
				target: { value: "2026-12-12T21:00" },
			});
			fireEvent.change(screen.getByLabelText("Starts from"), {
				target: { value: "kanazawa" },
			});
			flush();
			fireEvent.click(
				screen.getByRole("button", { name: "Save truck and shifts" }),
			);
			expect(
				await screen.findByRole("heading", { name: "Your schedule" }),
			).toBeTruthy();
			expect(await screen.findByText("Saved.")).toBeTruthy();
			await waitFor(() =>
				expect(screen.queryByText("Set up your truck and shifts")).toBeNull(),
			);
		} finally {
			vi.useRealTimers();
		}
	});

	it("/driver/profile shows the demo driver's saved truck", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-12-12T03:00:00Z"));
		try {
			renderAt("/driver/profile", { session: demoDriverSession });
			expect(await screen.findByLabelText("Capacity in pallets")).toHaveValue(
				"16",
			);
			expect(screen.getByRole("radio", { name: /Dry/ })).toBeChecked();
			expect(screen.getByLabelText("Starts")).toHaveValue("2026-12-12T14:30");
			expect(screen.getByLabelText("Starts from")).toHaveValue("kanazawa");
		} finally {
			vi.useRealTimers();
		}
	});
});

describe("shipper bookings", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("/shipper lists the shipper's own bookings with their status", async () => {
		renderAt("/shipper");
		const rows = await screen.findAllByRole("listitem");
		expect(rows.map((r) => /B-\d+/.exec(r.textContent ?? "")?.[0])).toEqual([
			"B-0467",
			"B-0317",
		]);
		expect(within(rows[0]!).getByText("Scheduled")).toBeTruthy();
		expect(within(rows[1]!).getByText("No truck yet")).toBeTruthy();
		expect(screen.queryByText("B-0412")).toBeNull();
		expect(
			screen
				.getAllByRole("link", { name: "Book a load" })
				.map((a) => a.getAttribute("href")),
		).toEqual(["/shipper/new", "/shipper/new"]);
	});

	it("marks only the current page in the nav", async () => {
		renderAt("/shipper/new");
		await screen.findByLabelText("What are you sending?");
		const nav = screen.getByRole("navigation", { name: "Shipper" });
		await waitFor(() =>
			expect(
				within(nav)
					.getAllByRole("link")
					.map((a) => a.getAttribute("aria-current")),
			).toEqual([null, "page", null]),
		);
	});

	it("/shipper/new offers the shipper's warehouses and the known places", async () => {
		renderAt("/shipper/new");
		const pickup = (await screen.findByLabelText(
			"Pick up from",
		)) as HTMLSelectElement;
		expect(screen.getByRole("heading", { name: "Book a load" })).toBeTruthy();
		expect(
			Array.from(pickup.querySelectorAll("optgroup")).map((g) => [
				g.label,
				g.querySelectorAll("option").length,
			]),
		).toEqual([
			["Your warehouses", 1],
			["Other places", 8],
		]);
		// The nav is the way back: no second "Back" link.
		expect(
			screen.queryByRole("link", { name: "Back to your bookings" }),
		).toBeNull();
	});

	it("a driver opening /shipper/new is told it is for shippers", async () => {
		renderAt("/shipper/new", { session: demoDriverSession });
		expect(await screen.findByText("This page is for shippers.")).toBeTruthy();
		expect(screen.queryByLabelText("What are you sending?")).toBeNull();
	});

	it("books a load and lands on its page with a toast and the plan, no diagnostics", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-12-12T03:00:00Z")); // 12:00 JST
		const { artifact } = await captureArtifact(
			async () => {
				renderAt("/shipper/new");
				const type = (label: string, value: string) => {
					fireEvent.input(screen.getByLabelText(label), { target: { value } });
					flush();
				};
				const choose = (label: string, value: string) => {
					fireEvent.change(screen.getByLabelText(label), {
						target: { value },
					});
					flush();
				};
				await screen.findByLabelText("What are you sending?");
				type("What are you sending?", "Plums, 20 boxes");
				type("Pallets", "2");
				type("Length (cm)", "110");
				type("Width (cm)", "110");
				type("Height (cm)", "120");
				choose("Pick up from", "wh:WH-hakusan");
				choose("Deliver to", "place:niigata");
				type("Ready from", "2026-12-12T14:00");
				type("Deliver by", "2026-12-12T18:00");
				fireEvent.click(screen.getByRole("button", { name: "Book this load" }));

				expect(
					await screen.findByRole("heading", { name: "Plums, 20 boxes" }),
				).toBeTruthy();
				expect(await screen.findByText("Booked B-0468.")).toBeTruthy();
				const status = screen.getByRole("region", { name: "Status" });
				expect(within(status).getByText("Scheduled")).toBeTruthy();
				expect(within(status).getByText("Direct")).toBeTruthy();
				const load = screen.getByRole("region", { name: "The load" });
				expect(load).toHaveTextContent("Hakusan base");
				expect(load).toHaveTextContent("Niigata produce market");
				expect(load).toHaveTextContent("110 × 110 × 120 cm");
				expect(screen.queryByLabelText("What are you sending?")).toBeNull();
			},
			{ scenario: "book a load" },
		);
		// The form's "Booking…" flag clearing is an expected, info-level revert.
		expectNoDiagnostics(artifact, {
			allow: ["FALLBACK_FLASH", "OPTIMISTIC_REVERTED"],
		});
	});

	it("/shipper/bookings/B-0467 shows the waypoint plan and the load", async () => {
		renderAt("/shipper/bookings/B-0467");
		expect(
			await screen.findByRole("heading", { name: "Peaches" }),
		).toBeTruthy();
		const status = screen.getByRole("region", { name: "Status" });
		expect(within(status).getByText("Waypoint")).toBeTruthy();
		expect(within(status).getByText("12/12 15:55")).toBeTruthy();
		expect(within(status).getByText("12/12 19:50")).toBeTruthy();
		const load = screen.getByRole("region", { name: "The load" });
		expect(load).toHaveTextContent("Hakusan base");
		expect(load).toHaveTextContent("Niigata market");
		expect(load).toHaveTextContent("1 pallet");
		expect(
			screen.getByRole("link", { name: "← Your bookings" }),
		).toHaveAttribute("href", "/shipper");
	});

	it("/shipper/bookings/B-0317 says why no truck was found", async () => {
		renderAt("/shipper/bookings/B-0317");
		const status = await screen.findByRole("region", { name: "Status" });
		expect(within(status).getByText("No truck yet")).toBeTruthy();
		const b0317 = defaultFixtures.bookings.find(
			(r) => r.booking.id === "B-0317",
		)!.booking;
		expect(b0317.status === "unassigned" && b0317.reason).toBeTruthy();
		if (b0317.status === "unassigned")
			expect(status).toHaveTextContent(b0317.reason);
		expect(status).toHaveTextContent("Waypoint tries again");
	});

	it("another shipper's booking is not found", async () => {
		renderAt("/shipper/bookings/B-0412");
		expect(
			await screen.findByText("We couldn't find that booking."),
		).toBeTruthy();
		expect(screen.queryByText("Something went wrong")).toBeNull();
	});
});

describe("shipper warehouses", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("/shipper/warehouses lists the warehouses with their free space", async () => {
		renderAt("/shipper/warehouses");
		const row = (await screen.findAllByRole("listitem"))[0]!;
		expect(
			within(row).getByRole("heading", { name: "Hakusan base" }),
		).toBeTruthy();
		expect(row).toHaveTextContent("WH-hakusan · holds 80 pallets");
		expect(row).toHaveTextContent("12.5 pallets free");
		expect(
			within(row).getByRole("link", { name: "Edit Hakusan base" }),
		).toHaveAttribute("href", "/shipper/warehouses/WH-hakusan");
		expect(
			screen.getByRole("link", { name: "Add a warehouse" }),
		).toHaveAttribute("href", "/shipper/warehouses/new");
		const nav = screen.getByRole("navigation", { name: "Shipper" });
		await waitFor(() =>
			expect(
				within(nav)
					.getAllByRole("link")
					.map((a) => a.getAttribute("aria-current")),
			).toEqual([null, null, "page"]),
		);
	});

	it("adds a warehouse and lists it", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-12-12T03:00:00Z"));
		renderAt("/shipper/warehouses/new");
		const code = await screen.findByLabelText("Code");
		fireEvent.input(code, { target: { value: "WH-uozu" } });
		fireEvent.change(screen.getByLabelText("Location"), {
			target: { value: "uozu" },
		});
		flush();
		// Choosing a place fills an empty name.
		expect(screen.getByLabelText("Name")).toHaveValue("Uozu");
		fireEvent.input(screen.getByLabelText("Capacity in pallets"), {
			target: { value: "30" },
		});
		flush();
		fireEvent.click(screen.getByRole("button", { name: "Add warehouse" }));
		expect(await screen.findByText("Added WH-uozu.")).toBeTruthy();
		expect(
			await screen.findByRole("heading", { name: "Warehouses" }),
		).toBeTruthy();
		expect(await screen.findByRole("heading", { name: "Uozu" })).toBeTruthy();
	});

	it("won't add a warehouse over an existing code", async () => {
		renderAt("/shipper/warehouses/new");
		fireEvent.input(await screen.findByLabelText("Code"), {
			target: { value: "WH-hakusan" },
		});
		flush();
		fireEvent.click(screen.getByRole("button", { name: "Add warehouse" }));
		flush();
		expect(
			screen.getAllByText("You already have a warehouse with this code."),
		).toHaveLength(2);
	});

	it("edits a warehouse with its code fixed", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-12-12T03:00:00Z"));
		renderAt("/shipper/warehouses/WH-hakusan");
		const code = await screen.findByLabelText("Code");
		expect(code).toHaveValue("WH-hakusan");
		expect(code).toHaveAttribute("readonly");
		const capacity = screen.getByLabelText("Capacity in pallets");
		expect(capacity).toHaveValue("80");
		fireEvent.input(capacity, { target: { value: "90" } });
		flush();
		fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
		expect(await screen.findByText("Saved WH-hakusan.")).toBeTruthy();
		expect(
			await screen.findByText("WH-hakusan · holds 90 pallets"),
		).toBeTruthy();
	});

	it("an unknown warehouse is not found", async () => {
		renderAt("/shipper/warehouses/WH-nope");
		expect(
			await screen.findByText("We couldn't find that warehouse."),
		).toBeTruthy();
	});
});

describe("redirects", () => {
	it("/pricing stays put for a signed-out visitor", async () => {
		renderAt("/pricing", { session: null });
		expect(
			await screen.findByRole("heading", { name: "Pricing" }),
		).toBeTruthy();
		expect(screen.getByRole("link", { name: "Sign in" })).toBeTruthy();
	});

	it("/pricing stays put for a signed-in shipper", async () => {
		renderAt("/pricing", { session: demoShipperSession });
		expect(
			await screen.findByRole("heading", { name: "Pricing" }),
		).toBeTruthy();
		expect(
			await screen.findByRole("link", { name: "Open app" }),
		).toHaveAttribute("href", "/shipper");
	});

	it("/ signed out shows the landing page and stays put", async () => {
		renderAt("/", { session: null });
		expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
		expect(screen.getByRole("link", { name: "Get started" })).toHaveAttribute(
			"href",
			"/login",
		);
		expect(
			screen.getAllByRole("link", { name: "See pricing" })[0],
		).toHaveAttribute("href", "/pricing");
		expect(
			screen.getByText(new RegExp(planPriceWithPeriodText())),
		).toBeTruthy();
		expect(screen.queryByText("Sign in to Waypoint")).toBeNull();
	});

	it("/ with no role goes to welcome", async () => {
		renderAt("/", { session: newGoogleUserSession });
		expect(await screen.findByText("Welcome, New user")).toBeTruthy();
	});

	it("/ goes to the shipper page for a shipper", async () => {
		renderAt("/", { session: demoShipperSession });
		expect(
			await screen.findByRole("heading", { name: "Your bookings" }),
		).toBeTruthy();
	});

	it("/ goes to the driver page for a driver", async () => {
		renderAt("/", { session: demoDriverSession });
		expect(await screen.findByText("T-112")).toBeTruthy();
	});

	it("/driver signed out signs in and comes back", async () => {
		renderAt("/driver", { session: null, googleSession: demoDriverSession });
		fireEvent.click(
			await screen.findByRole("button", { name: "Continue with Google" }),
		);
		expect(await screen.findByText("T-112")).toBeTruthy();
	});

	it("/driver signed out, then signing in as a shipper, ends on /shipper", async () => {
		renderAt("/driver", { session: null, googleSession: demoShipperSession });
		fireEvent.click(
			await screen.findByRole("button", { name: "Continue with Google" }),
		);
		expect(
			await screen.findByRole("heading", { name: "Your bookings" }),
		).toBeTruthy();
		expect(screen.queryByText("This page is for drivers.")).toBeNull();
	});

	it("/shipper with no role goes to welcome, then back to /shipper", async () => {
		renderAt("/shipper", { session: newGoogleUserSession });
		expect(await screen.findByText("Welcome, New user")).toBeTruthy();
		fireEvent.click(screen.getByRole("radio", { name: /Shipper/ }));
		flush();
		const next = screen.getByRole("button", {
			name: "Continue",
		}) as HTMLButtonElement;
		await waitFor(() => expect(next.disabled).toBe(false));
		fireEvent.click(next);
		expect(
			await screen.findByRole("heading", { name: "Your bookings" }),
		).toBeTruthy();
	});
});

describe("sign-in routes", () => {
	it("/login signed out shows the Google button", async () => {
		renderAt("/login", { session: null });
		expect(
			await screen.findByRole("button", { name: "Continue with Google" }),
		).toBeTruthy();
		expect(
			screen.getByRole("heading", { name: "Sign in to Waypoint" }),
		).toBeTruthy();
	});

	it("/login: a new Google user lands on the welcome page", async () => {
		renderAt("/login", { session: null, googleSession: newGoogleUserSession });
		fireEvent.click(
			await screen.findByRole("button", { name: "Continue with Google" }),
		);
		expect(await screen.findByText("Welcome, New user")).toBeTruthy();
	});

	it("/login?next=/driver goes to the driver page after sign-in", async () => {
		renderAt("/login?next=/driver", {
			session: null,
			googleSession: demoDriverSession,
		});
		fireEvent.click(
			await screen.findByRole("button", { name: "Continue with Google" }),
		);
		expect(await screen.findByText("T-112")).toBeTruthy();
	});

	it("/login ignores an off-site next", async () => {
		renderAt("/login?next=//evil.com", {
			session: null,
			googleSession: demoShipperSession,
		});
		fireEvent.click(
			await screen.findByRole("button", { name: "Continue with Google" }),
		);
		expect(
			await screen.findByRole("heading", { name: "Your bookings" }),
		).toBeTruthy();
	});

	it("/login redirects a signed-in user", async () => {
		renderAt("/login?next=/driver", { session: demoDriverSession });
		expect(await screen.findByText("T-112")).toBeTruthy();
		expect(
			screen.queryByRole("button", { name: "Continue with Google" }),
		).toBeNull();
	});

	it("/auth/callback with an error explains it and keeps next", async () => {
		renderAt(
			"/auth/callback?next=%2Fdriver&error=access_denied&error_description=Access+was+denied",
			{ session: null },
		);
		expect(await screen.findByText("Sign-in didn't finish")).toBeTruthy();
		expect(screen.getByText("Google sign-in was cancelled.")).toBeTruthy();
		// The URL's own description is never shown.
		expect(screen.queryByText("Access was denied")).toBeNull();
		expect(
			screen.getByRole("link", { name: "Try again" }).getAttribute("href"),
		).toBe("/login?next=%2Fdriver");
	});

	it("/auth/callback with another error says sign-in failed", async () => {
		renderAt("/auth/callback?error=server_error", { session: null });
		expect(
			await screen.findByText("Google sign-in failed. Try again."),
		).toBeTruthy();
	});

	it("/auth/callback without a session or error says sign-in didn't finish", async () => {
		renderAt("/auth/callback", { session: null });
		expect(
			await screen.findByText("Sign-in didn't finish. Try again."),
		).toBeTruthy();
		expect(
			screen.getByRole("link", { name: "Try again" }).getAttribute("href"),
		).toBe("/login");
	});

	it("/auth/callback with a session goes to next", async () => {
		renderAt("/auth/callback?next=%2Fdriver", { session: demoDriverSession });
		expect(await screen.findByText("T-112")).toBeTruthy();
	});

	it("/welcome: Continue needs a choice, then Driver lands on /driver, linked to the fixture driver", async () => {
		renderAt("/welcome", { session: newGoogleUserSession });
		const next = (await screen.findByRole("button", {
			name: "Continue",
		})) as HTMLButtonElement;
		expect(next.disabled).toBe(true);
		expect(screen.getByText("You can choose once.")).toBeTruthy();
		fireEvent.click(screen.getByRole("radio", { name: /Driver/ }));
		flush();
		await waitFor(() => expect(next.disabled).toBe(false));
		fireEvent.click(next);
		expect(await screen.findByText("T-112")).toBeTruthy();
	});

	it("/welcome redirects a user who already has a role", async () => {
		renderAt("/welcome");
		expect(
			await screen.findByRole("heading", { name: "Your bookings" }),
		).toBeTruthy();
	});

	it("/welcome signed out goes to sign-in", async () => {
		renderAt("/welcome", { session: null });
		expect(
			await screen.findByRole("button", { name: "Continue with Google" }),
		).toBeTruthy();
	});

	it("/welcome: Not you? Sign out returns to sign-in", async () => {
		renderAt("/welcome", { session: newGoogleUserSession });
		fireEvent.click(
			await screen.findByRole("button", { name: "Not you? Sign out" }),
		);
		expect(
			await screen.findByRole("button", { name: "Continue with Google" }),
		).toBeTruthy();
	});
});

describe("/account", () => {
	it("signed out signs in and comes back to /account", async () => {
		renderAt("/account", { session: null, googleSession: demoDriverSession });
		fireEvent.click(
			await screen.findByRole("button", { name: "Continue with Google" }),
		);
		expect(
			await screen.findByRole("heading", { name: "Account" }),
		).toBeTruthy();
		expect(screen.getByLabelText("Display name")).toBeTruthy();
	});

	it("with no role goes to welcome", async () => {
		renderAt("/account", { session: newGoogleUserSession });
		expect(await screen.findByText("Welcome, New user")).toBeTruthy();
	});

	it("shows a shipper their email, role and link", async () => {
		renderAt("/account", {
			session: { ...demoShipperSession, email: "s@example.com" },
		});
		expect(await screen.findByText("s@example.com")).toBeTruthy();
		expect(screen.getByText("Shipper")).toBeTruthy();
		expect(screen.getByText("Linked to shipper S-01")).toBeTruthy();
		expect(
			screen.getByText("Chosen when you joined. Ask us if it needs to change."),
		).toBeTruthy();
	});

	it("shows a driver their link, and a dash without an email", async () => {
		renderAt("/account", { session: demoDriverSession });
		expect(await screen.findByText("Linked to driver D-01")).toBeTruthy();
		expect(screen.getByText("—")).toBeTruthy();
	});

	it("shows a personal account when there is no link", async () => {
		renderAt("/account", {
			session: { ...demoDriverSession, driverId: undefined },
		});
		expect(
			await screen.findByText("Using your own Waypoint account."),
		).toBeTruthy();
	});

	it("saves only the changed field and updates the header", async () => {
		let spy!: ReturnType<typeof vi.spyOn>;
		renderAt("/account", {
			patchAuth: (a) => {
				spy = vi.spyOn(a, "updateProfile");
			},
		});
		const name = (await screen.findByLabelText(
			"Display name",
		)) as HTMLInputElement;
		fireEvent.input(name, { target: { value: "  New Name  " } });
		flush();
		const save = screen.getByRole("button", {
			name: "Save changes",
		}) as HTMLButtonElement;
		await waitFor(() => expect(save.disabled).toBe(false));
		fireEvent.click(save);
		expect(
			await screen.findByRole("button", { name: "Account menu, New Name" }),
		).toBeTruthy();
		expect(await screen.findByText("Saved.")).toBeTruthy();
		expect(spy).toHaveBeenCalledWith({ displayName: "New Name" });
		await waitFor(() => expect(save.disabled).toBe(true));
	});

	it("submits with Enter", async () => {
		renderAt("/account");
		const org = (await screen.findByLabelText(
			"Organisation",
		)) as HTMLInputElement;
		fireEvent.input(org, { target: { value: "Other farm" } });
		flush();
		fireEvent.submit(org.closest("form")!);
		expect(await screen.findByText("Saved.")).toBeTruthy();
	});

	it("disables Save when unchanged or blank, and flags long values", async () => {
		renderAt("/account");
		const name = (await screen.findByLabelText(
			"Display name",
		)) as HTMLInputElement;
		const org = screen.getByLabelText("Organisation") as HTMLInputElement;
		const save = screen.getByRole("button", {
			name: "Save changes",
		}) as HTMLButtonElement;
		expect(save.disabled).toBe(true);
		fireEvent.input(name, { target: { value: "   " } });
		flush();
		await waitFor(() => expect(save.disabled).toBe(true));
		expect(screen.getByText("Enter your name.")).toBeTruthy();
		fireEvent.input(name, {
			target: { value: "x".repeat(PROFILE_NAME_MAX + 1) },
		});
		flush();
		expect(
			await screen.findByText(`Use ${PROFILE_NAME_MAX} characters or fewer.`),
		).toBeTruthy();
		expect(save.disabled).toBe(true);
		fireEvent.input(name, {
			target: { value: demoShipperSession.displayName },
		});
		fireEvent.input(org, {
			target: { value: "y".repeat(PROFILE_ORG_MAX + 1) },
		});
		flush();
		expect(
			await screen.findByText(`Use ${PROFILE_ORG_MAX} characters or fewer.`),
		).toBeTruthy();
		expect(save.disabled).toBe(true);
	});

	it("shows a failure and keeps the typed value", async () => {
		renderAt("/account", {
			patchAuth: (a) => {
				a.updateProfile = async () => {
					throw new AuthError("unknown", "Server is down.");
				};
			},
		});
		const name = (await screen.findByLabelText(
			"Display name",
		)) as HTMLInputElement;
		fireEvent.input(name, { target: { value: "Typed" } });
		flush();
		const save = screen.getByRole("button", { name: "Save changes" });
		await waitFor(() =>
			expect((save as HTMLButtonElement).disabled).toBe(false),
		);
		fireEvent.click(save);
		expect(await screen.findByText("Server is down.")).toBeTruthy();
		expect(name.value).toBe("Typed");
	});
});

describe("full journey", () => {
	it("signs in, picks a role, edits the account, signs out, with no diagnostics", async () => {
		const { artifact } = await captureArtifact(
			async () => {
				renderAt("/driver", {
					session: null,
					googleSession: newGoogleUserSession,
				});
				fireEvent.click(
					await screen.findByRole("button", { name: "Continue with Google" }),
				);
				expect(await screen.findByText("Welcome, New user")).toBeTruthy();
				fireEvent.click(screen.getByRole("radio", { name: /Driver/ }));
				flush();
				const next = screen.getByRole("button", {
					name: "Continue",
				}) as HTMLButtonElement;
				await waitFor(() => expect(next.disabled).toBe(false));
				fireEvent.click(next);
				// The mock links D-01 on chooseRole, so the fixture trip shows.
				expect(await screen.findByText("T-112")).toBeTruthy();

				let trigger = screen.getByRole("button", { name: /^Account menu/ });
				fireEvent.keyDown(trigger, { key: "ArrowDown" });
				fireEvent.click(
					await screen.findByRole("menuitem", {
						name: "Account",
						hidden: true,
					}),
				);
				const name = (await screen.findByLabelText(
					"Display name",
				)) as HTMLInputElement;
				fireEvent.input(name, { target: { value: "Journey Driver" } });
				flush();
				const save = screen.getByRole("button", {
					name: "Save changes",
				}) as HTMLButtonElement;
				await waitFor(() => expect(save.disabled).toBe(false));
				fireEvent.click(save);
				trigger = await screen.findByRole("button", {
					name: "Account menu, Journey Driver",
				});

				fireEvent.keyDown(trigger, { key: "ArrowDown" });
				fireEvent.click(
					await screen.findByRole("menuitem", {
						name: "Sign out",
						hidden: true,
					}),
				);
				expect(await screen.findByText("Sign in to Waypoint")).toBeTruthy();
			},
			{ scenario: "full journey" },
		);
		expectNoDiagnostics(artifact, { allow: ["FALLBACK_FLASH"] });
	});
});

describe("auth failure", () => {
	it("a session() that rejects shows its message, not a blank page", async () => {
		renderAt("/driver", {
			patchAuth: (a) => {
				a.session = async () => {
					throw new AuthError(
						"unknown",
						"We couldn't load your account. Try again.",
					);
				};
			},
		});
		expect(
			await screen.findByText(
				"error: AuthError: We couldn't load your account. Try again.",
			),
		).toBeTruthy();
		expect(screen.queryByText("loading")).toBeNull();
	});
});

describe("reactivity diagnostics", () => {
	const cases: [string, () => Promise<unknown>, (Session | null)?][] = [
		["/", () => screen.findByRole("heading", { name: "Your bookings" })],
		["/shipper/new", () => screen.findByLabelText("What are you sending?")],
		["/shipper", () => screen.findByRole("heading", { name: "Your bookings" })],
		["/driver", () => screen.findByText("T-112"), demoDriverSession],
		[
			"/driver/profile",
			() => screen.findByLabelText("Capacity in pallets"),
			demoDriverSession,
		],
		[
			"/shipper/bookings/B-0467",
			() => screen.findByRole("heading", { name: "Peaches" }),
		],
		[
			"/shipper/warehouses",
			() => screen.findByText("WH-hakusan · holds 80 pallets"),
		],
		["/shipper/warehouses/new", () => screen.findByLabelText("Code")],
		["/shipper/warehouses/WH-hakusan", () => screen.findByLabelText("Code")],
		["/login", () => screen.findByText("Sign in to Waypoint"), null],
		[
			"/welcome",
			() => screen.findByText("Welcome, New user"),
			newGoogleUserSession,
		],
		[
			"/auth/callback?error=x",
			() => screen.findByText("Sign-in didn't finish"),
			null,
		],
		["/account", () => screen.findByLabelText("Display name")],
		["/no/such/page", () => screen.findByText("Page Not Found")],
	];
	it("/driver as a shipper emits none", async () => {
		const { artifact } = await captureArtifact(
			async () => {
				renderAt("/driver", { session: demoShipperSession });
				await screen.findByText("This page is for drivers.");
			},
			{ scenario: "/driver as a shipper" },
		);
		expectNoDiagnostics(artifact, { allow: ["FALLBACK_FLASH"] });
	});

	it.each(cases)("%s emits none", async (url, ready, session) => {
		const { artifact } = await captureArtifact(
			async () => {
				renderAt(url, session === undefined ? {} : { session });
				await ready();
				await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
			},
			{ scenario: url },
		);
		// FALLBACK_FLASH is info-level UX feedback, not a reactivity rule: with
		// zero-latency mocks every deliberate <Loading> fallback vanishes at once.
		expectNoDiagnostics(artifact, { allow: ["FALLBACK_FLASH"] });
	});

	it("the header's account menu emits none, open or after sign-out", async () => {
		const { artifact } = await captureArtifact(
			async () => {
				renderAt("/driver", { session: demoDriverSession });
				const trigger = await screen.findByRole("button", {
					name: /^Account menu/,
				});
				fireEvent.keyDown(trigger, { key: "ArrowDown" });
				const item = await screen.findByRole("menuitem", {
					name: "Sign out",
					hidden: true,
				});
				fireEvent.click(item);
				expect(await screen.findByText("Sign in to Waypoint")).toBeTruthy();
			},
			{ scenario: "account menu" },
		);
		expectNoDiagnostics(artifact, { allow: ["FALLBACK_FLASH"] });
	});
});
