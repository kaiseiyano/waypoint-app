import { render, screen } from "@solidjs/testing-library";
import { flush, Loading } from "solid-js";
import { describe, expect, it } from "vitest";
import { AuthProvider, useAuth, useHasRole } from "./context";
import { createMockAuth, demoSession } from "./mock";

describe("auth hooks", () => {
	it("useHasRole flips to false when the session drops the role", async () => {
		const client = createMockAuth(demoSession, { latencyMs: 0 });
		function Probe() {
			const isDriver = useHasRole(() => "driver");
			return <p>{isDriver() ? "is driver" : "not driver"}</p>;
		}
		render(() => (
			<AuthProvider client={client}>
				<Loading fallback={<p>loading</p>}>
					<Probe />
				</Loading>
			</AuthProvider>
		));
		flush();
		expect(await screen.findByText("is driver")).toBeTruthy();
		client.setSession({ ...demoSession, roles: ["dispatcher"] });
		flush();
		expect(await screen.findByText("not driver")).toBeTruthy();
	});

	it("useAuth returns the client passed to the provider", () => {
		const client = createMockAuth(demoSession, { latencyMs: 0 });
		let seen: unknown;
		function Probe() {
			seen = useAuth();
			return <p>probe</p>;
		}
		render(() => (
			<AuthProvider client={client}>
				<Probe />
			</AuthProvider>
		));
		flush();
		expect(seen).toBe(client);
	});
});
