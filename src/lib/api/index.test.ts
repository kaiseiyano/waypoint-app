import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createMockAuth,
	demoDriverSession,
	demoShipperSession,
} from "@/lib/auth/mock";
import { callerFromSession, createApi, readApiUrl } from "./index";

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("readApiUrl", () => {
	it("reads VITE_API_URL, and treats unset or blank as no URL", () => {
		expect(readApiUrl({ VITE_API_URL: " http://127.0.0.1:8080/api/v1 " })).toBe(
			"http://127.0.0.1:8080/api/v1",
		);
		expect(readApiUrl({ VITE_API_URL: "" })).toBeNull();
		expect(readApiUrl({ VITE_API_URL: "  " })).toBeNull();
		expect(readApiUrl({})).toBeNull();
	});

	it("is unset in tests, so they use the mock", () => {
		expect(readApiUrl()).toBeNull();
	});
});

describe("callerFromSession", () => {
	it("is the session's role and linked id", () => {
		expect(callerFromSession(demoShipperSession)).toEqual({
			role: "shipper",
			shipperId: "S-01",
		});
		expect(callerFromSession(demoDriverSession)).toEqual({
			role: "driver",
			driverId: "D-01",
		});
	});

	it("is null when signed out or without a role", () => {
		expect(callerFromSession(null)).toBeNull();
		expect(callerFromSession({ ...demoDriverSession, role: null })).toBeNull();
	});

	it("gives users without a link their own records after welcome", () => {
		expect(
			callerFromSession({ ...demoDriverSession, driverId: undefined }),
		).toEqual({ role: "driver", driverId: "user:U-demo-driver" });
		expect(
			callerFromSession({ ...demoShipperSession, shipperId: undefined }),
		).toEqual({ role: "shipper", shipperId: "user:U-demo-shipper" });
	});
});

describe("createApi", () => {
	it("talks to VITE_API_URL with the session's token when it is set", async () => {
		const fetch = vi.fn(async () => Response.json([]));
		vi.stubGlobal("fetch", fetch);
		const api = createApi(
			createMockAuth(demoShipperSession, { latencyMs: 0 }),
			"http://127.0.0.1:8080/api/v1",
		);
		expect(await api.listBookings()).toEqual([]);
		expect(fetch).toHaveBeenCalledWith(
			"http://127.0.0.1:8080/api/v1/bookings",
			expect.objectContaining({
				method: "GET",
				headers: expect.objectContaining({
					Authorization: "Bearer shipper-demo",
				}),
			}),
		);
	});

	it("uses the mock, as the session's caller, without a URL", async () => {
		const fetch = vi.fn();
		vi.stubGlobal("fetch", fetch);
		vi.spyOn(console, "info").mockImplementation(() => {});
		const shipper = createApi(
			createMockAuth(demoShipperSession, { latencyMs: 0 }),
			null,
		);
		expect((await shipper.listBookings()).map((b) => b.id)).toEqual([
			"B-0467",
			"B-0317",
		]);
		const driver = createApi(
			createMockAuth(demoDriverSession, { latencyMs: 0 }),
			null,
		);
		await expect(driver.listBookings()).rejects.toMatchObject({ status: 403 });
		expect(fetch).not.toHaveBeenCalled();
	});
});
