import { createRouter, memoryHistory } from "@solidjs/router";
import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { flush, Loading } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";
import { AuthError } from "@/lib/auth/errors";
import {
	createMockAuth,
	demoDriverSession,
	demoShipperSession,
} from "@/lib/auth/mock";
import type { Session } from "@/lib/domain";
import { UserMenu } from "./UserMenu";

function setup(
	session: Session,
	patch?: (auth: ReturnType<typeof createMockAuth>) => void,
) {
	const auth = createMockAuth(session, { latencyMs: 0 });
	patch?.(auth);
	const Router = createRouter({
		routes: [
			{ path: "/driver", component: () => <UserMenu /> },
			{ path: "/account", component: () => <p>account page</p> },
			{ path: "/login", component: () => <p>login page</p> },
		],
		history: memoryHistory("/driver"),
	});
	render(() => (
		<AuthProvider client={auth}>
			<Toaster />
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

const trigger = (name: string) =>
	screen.findByRole("button", { name: `Account menu, ${name}` });

// ArrowDown on the trigger opens the menu (jsdom does not turn Enter into a click).
async function openMenu(name: string) {
	const el = await trigger(name);
	fireEvent.keyDown(el, { key: "ArrowDown" });
	return el;
}

const base: Session = { ...demoDriverSession, avatarUrl: undefined };

describe("UserMenu trigger", () => {
	it("shows initials without an avatar url", async () => {
		setup({ ...base, displayName: "Rui Nabeshima" });
		const el = await trigger("Rui Nabeshima");
		expect(el).toHaveTextContent("RN");
		expect(el.querySelector("img")).toBeNull();
	});

	it("shows the photo with no referrer and no alt text", async () => {
		setup({ ...base, avatarUrl: "https://example.com/me.png" });
		const el = await trigger(base.displayName);
		const img = el.querySelector("img");
		expect(img).not.toBeNull();
		expect(img?.getAttribute("referrerpolicy")).toBe("no-referrer");
		expect(img?.getAttribute("alt")).toBe("");
		expect(img?.getAttribute("src")).toBe("https://example.com/me.png");
	});
});

describe("UserMenu content", () => {
	it("shows name, email, org and role", async () => {
		setup({
			...demoShipperSession,
			displayName: "Hana Sato",
			email: "hana@example.com",
			org: "Sato Farm",
		});
		await openMenu("Hana Sato");
		const menu = await screen.findByRole("menu", { hidden: true });
		expect(menu).toHaveTextContent("Hana Sato");
		expect(menu).toHaveTextContent("hana@example.com");
		expect(menu).toHaveTextContent("Sato Farm");
		expect(menu).toHaveTextContent("Shipper");
		expect(
			screen.getByRole("menuitem", { name: "Sign out", hidden: true }),
		).toBeTruthy();
		expect(
			screen.getByRole("menuitem", { name: "Account", hidden: true }),
		).toBeTruthy();
	});

	it("hides an empty org", async () => {
		setup({ ...base, displayName: "Ken", email: undefined, org: "" });
		await openMenu("Ken");
		const menu = await screen.findByRole("menu", { hidden: true });
		expect(menu).toHaveTextContent("Driver");
		expect(menu.textContent).not.toContain("()");
		expect(menu.querySelectorAll("span").length).toBe(2);
	});
});

describe("UserMenu sign out", () => {
	it("signs out and ends on the login page", async () => {
		const auth = setup(base);
		const signOut = vi.spyOn(auth, "signOut");
		await openMenu(base.displayName);
		fireEvent.click(
			await screen.findByRole("menuitem", { name: "Sign out", hidden: true }),
		);
		expect(await screen.findByText("login page")).toBeTruthy();
		expect(signOut).toHaveBeenCalledTimes(1);
	});

	it("shows the message and stays usable when sign-out fails", async () => {
		setup(base, (auth) => {
			auth.signOut = () =>
				Promise.reject(new AuthError("unknown", "Network is down."));
		});
		await openMenu(base.displayName);
		fireEvent.click(
			await screen.findByRole("menuitem", { name: "Sign out", hidden: true }),
		);
		expect(await screen.findByText("Network is down.")).toBeTruthy();
		await waitFor(() => {
			const item = screen.getByRole("menuitem", {
				name: "Sign out",
				hidden: true,
			});
			expect(item.getAttribute("aria-disabled")).not.toBe("true");
		});
		expect(screen.queryByText("login page")).toBeNull();
	});
});

describe("UserMenu account", () => {
	it("Account opens the account page", async () => {
		setup(base);
		await openMenu(base.displayName);
		fireEvent.click(
			await screen.findByRole("menuitem", { name: "Account", hidden: true }),
		);
		expect(await screen.findByText("account page")).toBeTruthy();
	});
});
