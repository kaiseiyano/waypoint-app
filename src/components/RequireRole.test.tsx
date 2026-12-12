import { render, screen, waitFor } from "@solidjs/testing-library";
import { flush, Loading } from "solid-js";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "@/lib/auth";
import { createMockAuth, demoSession } from "@/lib/auth/mock";
import type { Session } from "@/lib/domain";
import { RequireRole } from "./RequireRole";

function setup(session: Session | null) {
	const auth = createMockAuth(session, { latencyMs: 0 });
	render(() => (
		<AuthProvider client={auth}>
			<Loading fallback={<p>loading</p>}>
				<RequireRole role="dispatcher">
					<p>secret view</p>
				</RequireRole>
			</Loading>
		</AuthProvider>
	));
	flush();
	return auth;
}

const DENIED = "You don't have access to this view.";

describe("RequireRole", () => {
	it("renders children with the demo session", async () => {
		setup(demoSession);
		expect(await screen.findByText("secret view")).toBeTruthy();
	});

	it("renders the fallback when the role is missing", async () => {
		setup({ ...demoSession, roles: ["driver"] });
		expect(await screen.findByText(DENIED)).toBeTruthy();
		expect(screen.queryByText("secret view")).toBeNull();
	});

	it("renders the fallback with a null session", async () => {
		setup(null);
		expect(await screen.findByText(DENIED)).toBeTruthy();
	});

	it("reacts when the session changes", async () => {
		const auth = setup(demoSession);
		expect(await screen.findByText("secret view")).toBeTruthy();
		auth.setSession(null);
		flush();
		await waitFor(() => expect(screen.queryByText(DENIED)).toBeTruthy());
		expect(screen.queryByText("secret view")).toBeNull();
	});
});
