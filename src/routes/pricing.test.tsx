import { createRouter, memoryHistory } from "@solidjs/router";
import { render, screen } from "@solidjs/testing-library";
import { flush, Loading } from "solid-js";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "@/lib/auth";
import { createMockAuth } from "@/lib/auth/mock";
import Pricing from "./pricing";

describe("Pricing", () => {
	it("shows the one shipper plan and the free driver note", async () => {
		const auth = createMockAuth(null, { latencyMs: 0 });
		const Router = createRouter({
			routes: [{ path: "/pricing", component: Pricing }],
			history: memoryHistory("/pricing"),
		});
		render(() => (
			<>
				<AuthProvider client={auth}>
					<Router>
						{(props) => (
							<Loading fallback={<p>loading</p>}>{props.children}</Loading>
						)}
					</Router>
				</AuthProvider>
			</>
		));
		flush();
		expect(
			await screen.findByRole("heading", { level: 1, name: "Pricing" }),
		).toBeTruthy();
		expect(
			screen.getByRole("heading", { level: 2, name: "Shipper plan" }),
		).toBeTruthy();
		expect(screen.getByText("¥4,500")).toBeTruthy();
		expect(screen.getByText("/ month")).toBeTruthy();
		expect(screen.getByRole("link", { name: "Get started" })).toHaveAttribute(
			"href",
			"/login",
		);
		expect(screen.getByText("Drivers use Waypoint for free.")).toBeTruthy();
	});
});
