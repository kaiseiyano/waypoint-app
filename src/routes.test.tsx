import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { createRouter, memoryHistory } from "@solidjs/router";
import { Errored, flush, Loading } from "solid-js";
import { captureArtifact, expectNoDiagnostics } from "@solidjs/diagnostics";
import { describe, expect, it } from "vitest";
import { AppProviders } from "@/components/AppProviders";
import { defaultFixtures } from "@/lib/api/fixtures";
import type { WaypointApi } from "@/lib/api";
import { createMockApi } from "@/lib/api/mock";
import {
	createMockAuth,
	demoSession,
	newGoogleUserSession,
} from "@/lib/auth/mock";
import type { Session } from "@/lib/domain";
import { Router as AppRouter } from "@/router";

// Same route tree as the app, but on an in-memory history.
function renderAt(
	url: string,
	opts: {
		api?: WaypointApi;
		/** `null` starts signed out. Defaults to the demo session. */
		session?: Session | null;
		googleSession?: Session;
	} = {},
) {
	const Router = createRouter({
		...AppRouter.config,
		history: memoryHistory(url),
	});
	render(() => (
		<AppProviders
			api={opts.api ?? createMockApi(defaultFixtures, { latencyMs: 0 })}
			auth={createMockAuth(
				opts.session === undefined ? demoSession : opts.session,
				{ latencyMs: 0, googleSession: opts.googleSession },
			)}
		>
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

describe("routes", () => {
	it("/dispatch shows the header, the session and the current nav item", async () => {
		renderAt("/dispatch");
		expect(await screen.findByText("Simulated data")).toBeTruthy();
		expect(
			await screen.findByText(
				`${demoSession.displayName} (${demoSession.org})`,
			),
		).toBeTruthy();
		expect(
			await screen.findByRole("rowheader", { name: "T-107" }),
		).toBeTruthy();
		expect(screen.getByRole("rowheader", { name: "T-112" })).toBeTruthy();
		const current = screen.getByRole("link", { name: "Dispatch" });
		expect(current.getAttribute("aria-current")).toBe("page");
		expect(
			screen.getByRole("link", { name: "Trips" }).getAttribute("aria-current"),
		).toBeNull();
	});

	it("/dispatch/bookings renders a stub page", async () => {
		renderAt("/dispatch/bookings");
		expect(
			await screen.findByText("This page isn't designed yet."),
		).toBeTruthy();
		expect(
			screen
				.getByRole("link", { name: "Bookings" })
				.getAttribute("aria-current"),
		).toBe("page");
	});

	it("/shipper shows its label, the session and no nav", async () => {
		renderAt("/shipper");
		const log = await screen.findByRole("log");
		expect(log).toHaveTextContent("40 boxes of peaches");
		expect(log).toHaveTextContent("When does it need to reach Niigata?");
		expect(screen.getByText("Shipper")).toBeTruthy();
		expect(
			screen.getByText(`${demoSession.displayName} (${demoSession.org})`),
		).toBeTruthy();
		expect(screen.queryByRole("navigation")).toBeNull();
	});

	it("/driver shows its label, the session and no nav", async () => {
		renderAt("/driver");
		expect(await screen.findByText("T-112")).toBeTruthy();
		const items = await screen.findAllByRole("listitem");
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
			screen.getByText(`${demoSession.displayName} (${demoSession.org})`),
		).toBeTruthy();
		expect(screen.queryByRole("navigation")).toBeNull();
	});

	it("/driver without a driverId says the account isn't linked", async () => {
		renderAt("/driver", { session: { ...demoSession, driverId: undefined } });
		expect(
			await screen.findByText("Your account isn't linked to a driver."),
		).toBeTruthy();
	});

	it("/driver with no current trip says none is assigned", async () => {
		const base = createMockApi(defaultFixtures, { latencyMs: 0 });
		renderAt("/driver", { api: { ...base, getCurrentTrip: async () => null } });
		expect(await screen.findByText("No trip assigned today.")).toBeTruthy();
	});

	it("/shipper without a shipperId says the account isn't linked", async () => {
		renderAt("/shipper", { session: { ...demoSession, shipperId: undefined } });
		expect(
			await screen.findByText("Your account isn't linked to a shipper."),
		).toBeTruthy();
	});

	it("a failing trips panel stays contained on /dispatch", async () => {
		const base = createMockApi(defaultFixtures, { latencyMs: 0 });
		renderAt("/dispatch", {
			api: {
				...base,
				listTrips: async () => {
					throw new Error("Trips are unavailable");
				},
			},
		});
		const message = await screen.findByText("Trips are unavailable");
		const section = message.closest("section");
		expect(section).not.toBeNull();
		expect(section).toHaveTextContent("Return trips today");
		expect(section?.querySelector("button")?.textContent).toBe("Try again");
		expect(screen.getByRole("heading", { name: "Dispatch" })).toBeTruthy();
		expect(screen.getByText("Corridor map")).toBeTruthy();
	});

	it("retrying a failed trips panel loads the trips", async () => {
		const base = createMockApi(defaultFixtures, { latencyMs: 0 });
		let fail = true;
		renderAt("/dispatch", {
			api: {
				...base,
				listTrips: async () => {
					if (fail) throw new Error("Trips are unavailable");
					return base.listTrips();
				},
			},
		});
		await screen.findByText("Trips are unavailable");
		fail = false;
		fireEvent.click(screen.getByText("Try again"));
		flush();
		expect(
			await screen.findByRole("rowheader", { name: "T-107" }),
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
		renderAt("/login?next=/driver", { session: null });
		fireEvent.click(
			await screen.findByRole("button", { name: "Continue with Google" }),
		);
		expect(await screen.findByText("T-112")).toBeTruthy();
	});

	it("/login ignores an off-site next", async () => {
		renderAt("/login?next=//evil.com", { session: null });
		fireEvent.click(
			await screen.findByRole("button", { name: "Continue with Google" }),
		);
		expect(await screen.findByText("Open dispatcher")).toBeTruthy();
	});

	it("/login redirects a signed-in user", async () => {
		renderAt("/login?next=/driver");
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
		renderAt("/auth/callback?next=%2Fdriver");
		expect(await screen.findByText("T-112")).toBeTruthy();
	});

	it("/welcome: Continue needs a choice, then Driver lands on /driver (the mock leaves it unlinked)", async () => {
		renderAt("/welcome", { session: newGoogleUserSession });
		const next = (await screen.findByRole("button", {
			name: "Continue",
		})) as HTMLButtonElement;
		expect(next.disabled).toBe(true);
		expect(
			screen.getByText(
				"You can choose once. Dispatchers are added by an admin.",
			),
		).toBeTruthy();
		fireEvent.click(screen.getByRole("radio", { name: /Driver/ }));
		flush();
		await waitFor(() => expect(next.disabled).toBe(false));
		fireEvent.click(next);
		expect(
			await screen.findByText("Your account isn't linked to a driver."),
		).toBeTruthy();
	});

	it("/welcome redirects a user who already has roles", async () => {
		renderAt("/welcome");
		expect(await screen.findByText("Open dispatcher")).toBeTruthy();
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

describe("reactivity diagnostics", () => {
	const cases: [string, () => Promise<unknown>, (Session | null)?][] = [
		["/", () => screen.findByText("Open dispatcher")],
		["/dispatch", () => screen.findByRole("rowheader", { name: "T-107" })],
		["/dispatch/bookings", () => screen.findByText("Coming soon")],
		["/dispatch/trips", () => screen.findByText("Coming soon")],
		["/dispatch/feeder-runs", () => screen.findByText("Coming soon")],
		["/dispatch/billing", () => screen.findByText("Coming soon")],
		["/shipper", () => screen.findByRole("log")],
		["/driver", () => screen.findByText("T-112")],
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
		["/no/such/page", () => screen.findByText("Page Not Found")],
	];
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
});
