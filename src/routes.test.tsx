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
import { Toaster } from "@/components/ui/sonner";
import { AuthError } from "@/lib/auth/errors";
import { AppProviders } from "@/components/AppProviders";
import { defaultFixtures } from "@/lib/api/fixtures";
import type { WaypointApi } from "@/lib/api";
import { createMockApi } from "@/lib/api/mock";
import {
	createMockAuth,
	demoDriverSession,
	demoShipperSession,
	newGoogleUserSession,
} from "@/lib/auth/mock";
import { PROFILE_NAME_MAX, PROFILE_ORG_MAX } from "@/lib/constants";
import type { Session } from "@/lib/domain";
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
	const Router = createRouter({
		...AppRouter.config,
		history: memoryHistory(url),
	});
	render(() => (
		<AppProviders
			api={opts.api ?? createMockApi(defaultFixtures, { latencyMs: 0 })}
			auth={auth}
		>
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
		]);
	});

	it("/driver shows its label, the session and no nav", async () => {
		renderAt("/driver", { session: demoDriverSession });
		expect(await screen.findByText("T-112")).toBeTruthy();
		const stopsSection = await screen.findByRole("region", {
			name: "Today's stops",
		});
		const items = within(stopsSection).getAllByRole("listitem");
		expect(items).toHaveLength(5);
		expect(items.map((i) => i.textContent?.[0])).toEqual([
			"1",
			"2",
			"3",
			"4",
			"5",
		]);
		expect(screen.getByText("Driver")).toBeTruthy();
		expect(
			screen.getByRole("button", {
				name: `Account menu, ${demoDriverSession.displayName}`,
			}),
		).toBeTruthy();
		expect(screen.queryByRole("navigation")).toBeNull();
	});

	it("/driver without a driverId says the account isn't linked", async () => {
		renderAt("/driver", {
			session: { ...demoDriverSession, driverId: undefined },
		});
		expect(
			await screen.findByText("Your account isn't linked to a driver."),
		).toBeTruthy();
		expect(screen.queryByRole("region", { name: "Route map" })).toBeNull();
		expect(fake.instances).toHaveLength(0);
	});

	it("/driver with no current trip says none is assigned", async () => {
		const base = createMockApi(defaultFixtures, { latencyMs: 0 });
		renderAt("/driver", {
			session: demoDriverSession,
			api: { ...base, getCurrentTrip: async () => null },
		});
		expect(await screen.findByText("No trip assigned today.")).toBeTruthy();
		expect(screen.queryByRole("region", { name: "Route map" })).toBeNull();
		expect(fake.instances).toHaveLength(0);
	});

	it("/shipper without a shipperId says the account isn't linked", async () => {
		renderAt("/shipper", {
			session: { ...demoShipperSession, shipperId: undefined },
		});
		expect(
			await screen.findByText("Your account isn't linked to a shipper."),
		).toBeTruthy();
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
	const driverTrip = () => renderAt("/driver", { session: demoDriverSession });

	it("shows the trip, the route map with its legend, the stops and the actions", async () => {
		driverTrip();
		expect(await screen.findByText("T-112")).toBeTruthy();

		const route = await screen.findByRole("region", { name: "Route" });
		const map = within(route).getByRole("region", { name: "Route map" });
		const described = document.getElementById(
			map.getAttribute("aria-describedby")!,
		);
		expect(described?.textContent).toBe(
			"5 stops, Kanazawa depot to Niigata produce market, 2 added by matching.",
		);
		const legend = within(route).getByRole("list", { name: "Map key" });
		expect(within(legend).getByText("Added by matching")).toBeTruthy();

		const stops = screen.getByRole("region", { name: "Today's stops" });
		expect(
			within(stops)
				.getAllByRole("listitem")
				.map((i) => i.textContent?.[0]),
		).toEqual(["1", "2", "3", "4", "5"]);

		expect(screen.getByRole("heading", { name: "Trip actions" })).toBeTruthy();
		await waitFor(() => expect(fake.instances).toHaveLength(1));
	});

	it("reads in the order summary, map, stops, actions, updates", async () => {
		driverTrip();
		await screen.findByRole("region", { name: "Route" });
		const nodes = [
			screen.getByText("T-112"),
			screen.getByRole("region", { name: "Route" }),
			screen.getByRole("region", { name: "Today's stops" }),
			screen.getByRole("heading", { name: "Trip actions" }),
			await screen.findByRole("region", { name: "Trip updates" }),
		];
		for (let i = 0; i < nodes.length - 1; i++) {
			expect(
				nodes[i]!.compareDocumentPosition(nodes[i + 1]!) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy();
		}
	});

	it("lists the trip updates", async () => {
		driverTrip();
		const updates = await screen.findByRole("region", { name: "Trip updates" });
		await waitFor(() =>
			expect(updates).toHaveTextContent("2 stops added by matching"),
		);
		expect(updates).toHaveTextContent("+28 min");
		expect(updates).toHaveTextContent("Uozu");
	});

	it("keeps the trip, stops and actions when the updates fail to load", async () => {
		const base = createMockApi(defaultFixtures, { latencyMs: 0 });
		renderAt("/driver", {
			session: demoDriverSession,
			api: {
				...base,
				listTripUpdates: async () => {
					throw new Error("Updates are unavailable.");
				},
			},
		});
		const updates = await screen.findByRole("region", { name: "Trip updates" });
		expect(
			await within(updates).findByText("Updates are unavailable."),
		).toBeTruthy();
		expect(screen.getByText("T-112")).toBeTruthy();
		expect(
			await screen.findByRole("region", { name: "Today's stops" }),
		).toBeTruthy();
		expect(screen.getByRole("heading", { name: "Trip actions" })).toBeTruthy();
		await waitFor(() => expect(fake.instances).toHaveLength(1));
	});

	it("starts the trip without remounting the map or the stops", async () => {
		driverTrip();
		await screen.findByRole("region", { name: "Route" });
		await waitFor(() => expect(fake.instances).toHaveLength(1));
		const stops = screen.getByRole("region", { name: "Today's stops" });
		fireEvent.click(screen.getByRole("button", { name: "Start trip" }));
		await waitFor(() =>
			expect(
				screen.getByRole("region", { name: "Trip actions" }),
			).toHaveTextContent(/En route since \d\d:\d\d/),
		);
		expect(screen.queryByRole("button", { name: "Start trip" })).toBeNull();
		expect(screen.getAllByText("En route").length).toBeGreaterThan(0);
		expect(screen.getByRole("region", { name: "Today's stops" })).toBe(stops);
		expect(within(stops).getAllByRole("listitem")).toHaveLength(5);
		expect(fake.instances).toHaveLength(1);
	});

	it("shows the error state and no map when the stops fail to load", async () => {
		const base = createMockApi(defaultFixtures, { latencyMs: 0 });
		renderAt("/driver", {
			session: demoDriverSession,
			api: {
				...base,
				listStops: async () => {
					throw new Error("Stops are unavailable.");
				},
			},
		});
		expect(await screen.findByText("Stops are unavailable.")).toBeTruthy();
		expect(screen.getByText("T-112")).toBeTruthy();
		expect(screen.queryByRole("region", { name: "Route map" })).toBeNull();
		expect(screen.queryByRole("region", { name: "Today's stops" })).toBeNull();
		expect(fake.instances).toHaveLength(0);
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
			"B-0431",
			"B-0467",
			"B-0455",
		]);
		expect(within(rows[0]!).getByText("Confirmed")).toBeTruthy();
		expect(within(rows[1]!).getByText("Truck proposed")).toBeTruthy();
		expect(within(rows[2]!).getByText("Finding a truck")).toBeTruthy();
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
			).toEqual([null, "page"]),
		);
	});

	it("/shipper/new shows the form with the places as options", async () => {
		renderAt("/shipper/new");
		const pickup = (await screen.findByLabelText(
			"Pick up from",
		)) as HTMLSelectElement;
		expect(screen.getByRole("heading", { name: "Book a load" })).toBeTruthy();
		expect(
			Array.from(pickup.options)
				.slice(1)
				.map((o) => o.textContent),
		).toEqual(defaultFixtures.places.map((p) => p.name).sort());
		// The nav is the way back: no second "Back" link.
		expect(
			screen.queryByRole("link", { name: "Back to your bookings" }),
		).toBeNull();
	});

	it("/shipper/new without a shipperId says the account isn't linked", async () => {
		renderAt("/shipper/new", {
			session: { ...demoShipperSession, shipperId: undefined },
		});
		expect(
			await screen.findByText("Your account isn't linked to a shipper."),
		).toBeTruthy();
	});

	it("a driver opening /shipper/new is told it is for shippers", async () => {
		renderAt("/shipper/new", { session: demoDriverSession });
		expect(await screen.findByText("This page is for shippers.")).toBeTruthy();
		expect(screen.queryByLabelText("What are you sending?")).toBeNull();
	});

	it("books a load, lands on the list with a toast and the new booking, no diagnostics", async () => {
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
				choose("Pick up from", defaultFixtures.places[7]!.id);
				choose("Deliver to", defaultFixtures.places[2]!.id);
				type("Ready from", "2026-12-12T14:00");
				type("Deliver by", "2026-12-12T18:00");
				fireEvent.click(screen.getByRole("button", { name: "Book this load" }));

				expect(
					await screen.findByRole("heading", { name: "Your bookings" }),
				).toBeTruthy();
				expect(await screen.findByText("Booked B-0468.")).toBeTruthy();
				// The toast is a list item too, so count the booking headings.
				await screen.findByText("B-0468");
				expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(4);
				const added = screen.getByText("B-0468").closest("li")!;
				expect(within(added).getByText("Plums, 20 boxes")).toBeTruthy();
				expect(within(added).getByText("Finding a truck")).toBeTruthy();
				expect(screen.queryByLabelText("What are you sending?")).toBeNull();
			},
			{ scenario: "book a load" },
		);
		// The form's "Booking…" flag clearing is an expected, info-level revert.
		expectNoDiagnostics(artifact, {
			allow: ["FALLBACK_FLASH", "OPTIMISTIC_REVERTED"],
		});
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

	it("says when the account isn't linked", async () => {
		renderAt("/account", {
			session: { ...demoDriverSession, driverId: undefined },
		});
		expect(
			await screen.findByText(
				"Not linked yet. An admin links your account to your driver or shipper record.",
			),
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
