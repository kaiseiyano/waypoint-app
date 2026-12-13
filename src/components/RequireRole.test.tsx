import { createRouter, memoryHistory } from "@solidjs/router";
import { render, screen } from "@solidjs/testing-library";
import { flush, Loading } from "solid-js";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "@/lib/auth";
import {
	createMockAuth,
	demoDriverSession,
	demoShipperSession,
} from "@/lib/auth/mock";
import type { Session } from "@/lib/domain";
import { RequireRole } from "./RequireRole";

function setup(session: Session | null, anyRole = false) {
	const auth = createMockAuth(session, { latencyMs: 0 });
	const Router = createRouter({
		routes: [
			{
				path: "/driver",
				component: () => (
					<RequireRole role={anyRole ? undefined : "driver"}>
						<p>secret view</p>
					</RequireRole>
				),
			},
			{ path: "/login", component: () => <p>login page</p> },
			{ path: "/welcome", component: () => <p>welcome page</p> },
		],
		history: memoryHistory("/driver?x=1"),
	});
	render(() => (
		<AuthProvider client={auth}>
			<Router>
				{(props) => (
					<Loading fallback={<p>loading</p>}>{props.children}</Loading>
				)}
			</Router>
		</AuthProvider>
	));
	flush();
	return auth;
}

const DENIED = "This page is for drivers.";

describe("RequireRole", () => {
	it("renders children with the matching role", async () => {
		setup(demoDriverSession);
		expect(await screen.findByText("secret view")).toBeTruthy();
	});

	it("tells another role the page isn't theirs, with a link home", async () => {
		setup(demoShipperSession);
		expect(await screen.findByText(DENIED)).toBeTruthy();
		expect(screen.getByText("You're signed in as a shipper.")).toBeTruthy();
		expect(
			screen
				.getByRole("link", { name: "Go to your page" })
				.getAttribute("href"),
		).toBe("/shipper");
		expect(screen.queryByText("secret view")).toBeNull();
	});

	it("sends a signed-out user to login", async () => {
		setup(null);
		expect(await screen.findByText("login page")).toBeTruthy();
		expect(screen.queryByText(DENIED)).toBeNull();
		expect(screen.queryByText("secret view")).toBeNull();
	});

	it("sends a user with no role to welcome", async () => {
		setup({ ...demoDriverSession, role: null });
		expect(await screen.findByText("welcome page")).toBeTruthy();
		expect(screen.queryByText(DENIED)).toBeNull();
	});

	it("reacts when the session changes", async () => {
		const auth = setup(demoDriverSession);
		expect(await screen.findByText("secret view")).toBeTruthy();
		auth.setSession(null);
		flush();
		expect(await screen.findByText("login page")).toBeTruthy();
		expect(screen.queryByText("secret view")).toBeNull();
	});
});

describe("RequireRole without a role", () => {
	it("renders children for any role", async () => {
		setup(demoShipperSession, true);
		expect(await screen.findByText("secret view")).toBeTruthy();
	});

	it("sends a signed-out user to login", async () => {
		setup(null, true);
		expect(await screen.findByText("login page")).toBeTruthy();
	});

	it("sends a user with no role to welcome", async () => {
		setup({ ...demoDriverSession, role: null }, true);
		expect(await screen.findByText("welcome page")).toBeTruthy();
		expect(screen.queryByText("secret view")).toBeNull();
	});
});
