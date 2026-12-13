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
import { SiteLayout } from "./SiteLayout";

function setup(session: Session | null) {
	const auth = createMockAuth(session, { latencyMs: 0 });
	const Router = createRouter({
		routes: [
			{ path: "/pricing", component: () => <SiteLayout>content</SiteLayout> },
		],
		history: memoryHistory("/pricing"),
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
}

describe("SiteLayout", () => {
	it("shows Sign in when signed out, and Pricing links", async () => {
		setup(null);
		const link = await screen.findByRole("link", { name: "Sign in" });
		expect(link).toHaveAttribute("href", "/login");
		expect(screen.queryByRole("link", { name: "Open app" })).toBeNull();
		expect(screen.getAllByRole("link", { name: "Pricing" })).toHaveLength(2);
		expect(screen.getByRole("link", { name: "Waypoint" })).toHaveAttribute(
			"href",
			"/",
		);
		expect(screen.getByText("content")).toBeInTheDocument();
	});

	it("points a shipper's Open app at the shipper area", async () => {
		setup(demoShipperSession);
		const link = await screen.findByRole("link", { name: "Open app" });
		expect(link).toHaveAttribute("href", "/shipper");
		expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
	});

	it("points a driver's Open app at the driver area", async () => {
		setup(demoDriverSession);
		const link = await screen.findByRole("link", { name: "Open app" });
		expect(link).toHaveAttribute("href", "/driver");
	});
});
