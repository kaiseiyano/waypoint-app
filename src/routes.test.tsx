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
	demoDriverSession,
	demoShipperSession,
	newGoogleUserSession,
} from "@/lib/auth/mock";
import type { Session } from "@/lib/domain";
import { Router as AppRouter } from "@/router";

// Same route tree as the app, but on an in-memory history.
function renderAt(
	url: string,
	opts: {
		api?: WaypointApi;
		/** `null` starts signed out. Defaults to the demo shipper. */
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
				opts.session === undefined ? demoShipperSession : opts.session,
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
	it("/shipper shows its label, the session and no nav", async () => {
		renderAt("/shipper");
		const log = await screen.findByRole("log");
		expect(log).toHaveTextContent("40 boxes of peaches");
		expect(log).toHaveTextContent("When does it need to reach Niigata?");
		expect(screen.getByText("Shipper")).toBeTruthy();
		expect(
			screen.getByRole("button", {
				name: `Account menu, ${demoShipperSession.displayName}`,
			}),
		).toBeTruthy();
		expect(screen.queryByRole("navigation")).toBeNull();
	});

	it("/driver shows its label, the session and no nav", async () => {
		renderAt("/driver", { session: demoDriverSession });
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
	});

	it("/driver with no current trip says none is assigned", async () => {
		const base = createMockApi(defaultFixtures, { latencyMs: 0 });
		renderAt("/driver", {
			session: demoDriverSession,
			api: { ...base, getCurrentTrip: async () => null },
		});
		expect(await screen.findByText("No trip assigned today.")).toBeTruthy();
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
		expect(screen.queryByRole("log")).toBeNull();
	});

	it("/dispatch is a page not found", async () => {
		renderAt("/dispatch");
		expect(await screen.findByText("Page Not Found")).toBeTruthy();
	});
});

describe("redirects", () => {
	it("/ signed out goes to sign-in", async () => {
		renderAt("/", { session: null });
		expect(
			await screen.findByRole("button", { name: "Continue with Google" }),
		).toBeTruthy();
	});

	it("/ with no role goes to welcome", async () => {
		renderAt("/", { session: newGoogleUserSession });
		expect(await screen.findByText("Welcome, New user")).toBeTruthy();
	});

	it("/ goes to the shipper page for a shipper", async () => {
		renderAt("/", { session: demoShipperSession });
		expect(await screen.findByRole("log")).toBeTruthy();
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
		expect(await screen.findByRole("log")).toBeTruthy();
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
		expect(await screen.findByRole("log")).toBeTruthy();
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
		expect(await screen.findByRole("log")).toBeTruthy();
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
		expect(await screen.findByRole("log")).toBeTruthy();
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
		["/", () => screen.findByRole("log")],
		["/shipper", () => screen.findByRole("log")],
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
