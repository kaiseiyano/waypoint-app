import { render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
	instances: [] as {
		options: Record<string, any>;
		addControl: ReturnType<typeof vi.fn>;
		fitBounds: ReturnType<typeof vi.fn>;
		resize: ReturnType<typeof vi.fn>;
		on: ReturnType<typeof vi.fn>;
		remove: ReturnType<typeof vi.fn>;
	}[],
	overlays: [] as { props: unknown; setProps: ReturnType<typeof vi.fn> }[],
	navs: [] as { options: unknown }[],
	workerUrls: [] as { url: string; mapsBefore: number }[],
	throwOnNew: false,
}));

vi.mock("maplibre-gl", () => {
	class FakeMap {
		options: Record<string, any>;
		addControl = vi.fn();
		fitBounds = vi.fn();
		resize = vi.fn();
		on = vi.fn();
		handlers: Record<string, (e: unknown) => void> = {};
		remove = vi.fn();
		touchZoomRotate = { disableRotation: vi.fn() };
		constructor(options: Record<string, any>) {
			if (h.throwOnNew) throw new Error("no WebGL");
			this.options = options;
			h.instances.push(this);
		}
	}
	class FakeNav {
		options: unknown;
		constructor(options: unknown) {
			this.options = options;
			h.navs.push(this);
		}
	}
	const setWorkerUrl = (url: string) => {
		h.workerUrls.push({ url, mapsBefore: h.instances.length });
	};
	return {
		default: { Map: FakeMap, NavigationControl: FakeNav, setWorkerUrl },
		Map: FakeMap,
		NavigationControl: FakeNav,
		setWorkerUrl,
	};
});
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("@deck.gl/mapbox", () => ({
	MapboxOverlay: class {
		props: unknown;
		setProps = vi.fn();
		constructor(props: unknown) {
			this.props = props;
			h.overlays.push(this);
		}
	},
}));

vi.mock("@/lib/map-layers", () => ({
	buildTripLayers: (stops: unknown[]) => [{ id: "fake", count: stops.length }],
}));

import { createSignal, flush } from "solid-js";
import { defaultFixtures } from "@/lib/api/fixtures";
import {
	MAP_DEFAULT_CENTER,
	MAP_DEFAULT_ZOOM,
	MAP_FIT_PADDING_PX,
	MAP_REFIT_DURATION_MS,
	MAP_RESIZE_DEBOUNCE_MS,
} from "@/lib/constants";
import { stopsBounds } from "@/lib/map";
import { MAP_BACKGROUND_CSS } from "@/lib/map-colors";
import { TripMap } from "./TripMap";

beforeEach(() => {
	h.instances.length = 0;
	h.overlays.length = 0;
	h.navs.length = 0;
	h.workerUrls.length = 0;
	h.throwOnNew = false;
	vi.unstubAllGlobals();
	vi.spyOn(console, "warn").mockImplementation(() => {});
});

const t112 = defaultFixtures.stops.filter((s) => s.tripId === "T-112");

describe("TripMap", () => {
	it("points MapLibre at its bundled worker before creating the map", async () => {
		render(() => <TripMap stops={t112} />);
		await waitFor(() => expect(h.instances).toHaveLength(1));
		expect(h.workerUrls).toHaveLength(1);
		expect(h.workerUrls[0].url).toMatch(/maplibre-gl-worker/);
		expect(h.workerUrls[0].mapsBefore).toBe(0);
	});

	it("starts fitted to the stops and pushes layers", async () => {
		render(() => <TripMap stops={t112} />);
		await waitFor(() => expect(h.instances).toHaveLength(1));
		const o = h.instances[0].options;
		expect(o.bounds).toEqual(stopsBounds(t112));
		expect(o.fitBoundsOptions).toEqual({ padding: MAP_FIT_PADDING_PX });
		expect(o.center).toBeUndefined();
		expect(o.zoom).toBeUndefined();
		await waitFor(() =>
			expect(h.overlays[0].setProps).toHaveBeenCalledWith({
				layers: [{ id: "fake", count: 5 }],
			}),
		);
		expect(h.instances[0].fitBounds).not.toHaveBeenCalled();
	});

	it("refits when the stops change, without recreating the map", async () => {
		const [stops, setStops] = createSignal(t112);
		render(() => <TripMap stops={stops()} />);
		await waitFor(() => expect(h.overlays[0]?.setProps).toHaveBeenCalled());
		const fewer = t112.slice(0, 2);
		setStops(fewer);
		flush();
		await waitFor(() =>
			expect(h.instances[0].fitBounds).toHaveBeenCalledWith(
				stopsBounds(fewer),
				{
					padding: MAP_FIT_PADDING_PX,
					animate: true,
					duration: MAP_REFIT_DURATION_MS,
				},
			),
		);
		expect(h.overlays[0].setProps).toHaveBeenLastCalledWith({
			layers: [{ id: "fake", count: 2 }],
		});
		expect(h.instances).toHaveLength(1);
		expect(h.overlays).toHaveLength(1);
	});

	it("shows loading, then creates the map with default view and background first", async () => {
		render(() => <TripMap stops={[]} />);
		expect(screen.getByText("Loading map…")).toBeTruthy();
		await waitFor(() => expect(h.instances).toHaveLength(1));
		const o = h.instances[0].options;
		expect(o.center).toEqual(MAP_DEFAULT_CENTER);
		expect(o.zoom).toBe(MAP_DEFAULT_ZOOM);
		expect(o.pitch).toBe(0);
		expect(o.bearing).toBe(0);
		expect(o.style.layers[0]).toMatchObject({
			type: "background",
			paint: { "background-color": MAP_BACKGROUND_CSS },
		});
		await waitFor(() => expect(screen.queryByText("Loading map…")).toBeNull());
	});

	it("adds one deck.gl overlay with no layers", async () => {
		render(() => <TripMap stops={[]} />);
		await waitFor(() => expect(h.instances).toHaveLength(1));
		expect(h.overlays).toHaveLength(1);
		expect(h.overlays[0].props).toEqual({ layers: [] });
		expect(h.instances[0].addControl).toHaveBeenCalledWith(h.overlays[0]);
	});

	it("shows the failure message when the map cannot be created", async () => {
		h.throwOnNew = true;
		render(() => <TripMap stops={[]} />);
		expect(
			await screen.findByText(
				"Map unavailable. Every stop is in the list below.",
			),
		).toBeTruthy();
	});

	it("removes the map on unmount", async () => {
		const { unmount } = render(() => <TripMap stops={[]} />);
		await waitFor(() => expect(h.instances).toHaveLength(1));
		unmount();
		expect(h.instances[0].remove).toHaveBeenCalledTimes(1);
	});

	it("does not animate the refit under reduced motion", async () => {
		const mm = vi.fn().mockReturnValue({ matches: true });
		vi.stubGlobal("matchMedia", mm);
		window.matchMedia = mm as unknown as typeof window.matchMedia;
		try {
			const [stops, setStops] = createSignal(t112);
			render(() => <TripMap stops={stops()} />);
			await waitFor(() => expect(h.overlays[0]?.setProps).toHaveBeenCalled());
			setStops(t112.slice(0, 2));
			flush();
			await waitFor(() =>
				expect(h.instances[0].fitBounds).toHaveBeenCalledWith(
					expect.anything(),
					expect.objectContaining({ animate: false }),
				),
			);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it("uses cooperative gestures and a zoom-only navigation control", async () => {
		render(() => <TripMap stops={t112} />);
		await waitFor(() => expect(h.instances).toHaveLength(1));
		expect(h.instances[0].options.cooperativeGestures).toBe(true);
		await waitFor(() => expect(h.navs).toHaveLength(1));
		expect(h.navs[0].options).toEqual({ showCompass: false });
		expect(h.instances[0].addControl).toHaveBeenCalledWith(
			h.navs[0],
			"bottom-right",
		);
	});

	it("describes the route for screen readers", async () => {
		render(() => <TripMap stops={t112} />);
		const region = screen.getByRole("region", { name: "Route map" });
		const id = region.getAttribute("aria-describedby")!;
		expect(document.getElementById(id)!.textContent).toBe(
			"5 stops, Kanazawa depot to Niigata produce market, 2 added by matching.",
		);
	});

	it("offers Show whole route only after the driver moves the map", async () => {
		render(() => <TripMap stops={t112} />);
		await waitFor(() => expect(h.instances).toHaveLength(1));
		await waitFor(() => expect(h.instances[0].on).toHaveBeenCalled());
		expect(
			screen.queryByRole("button", { name: "Show whole route" }),
		).toBeNull();
		const call = h.instances[0].on.mock.calls.find(
			(c) => c[0] === "movestart",
		)!;
		// A programmatic move has no originalEvent: no button.
		call[1]({});
		flush();
		expect(
			screen.queryByRole("button", { name: "Show whole route" }),
		).toBeNull();
		call[1]({ originalEvent: {} });
		const button = await screen.findByRole("button", {
			name: "Show whole route",
		});
		button.click();
		expect(h.instances[0].fitBounds).toHaveBeenCalledWith(
			stopsBounds(t112),
			expect.objectContaining({ padding: MAP_FIT_PADDING_PX }),
		);
		await waitFor(() =>
			expect(
				screen.queryByRole("button", { name: "Show whole route" }),
			).toBeNull(),
		);
	});

	describe("when its container is resized", () => {
		const observers: {
			cb: (e: { contentRect: { width: number; height: number } }[]) => void;
			disconnect: ReturnType<typeof vi.fn>;
		}[] = [];
		beforeEach(() => {
			observers.length = 0;
			vi.stubGlobal(
				"ResizeObserver",
				class {
					cb: (typeof observers)[number]["cb"];
					disconnect = vi.fn();
					observe = vi.fn();
					constructor(cb: (typeof observers)[number]["cb"]) {
						this.cb = cb;
						observers.push(this);
					}
				},
			);
		});
		const resize = (width: number, height: number) =>
			observers[0].cb([{ contentRect: { width, height } }]);

		it("refits without animation once the size settles", async () => {
			render(() => <TripMap stops={t112} />);
			await waitFor(() => expect(observers).toHaveLength(1));
			resize(600, 600);
			resize(640, 600);
			expect(h.instances[0].fitBounds).not.toHaveBeenCalled();
			await waitFor(() =>
				expect(h.instances[0].fitBounds).toHaveBeenCalledTimes(1),
			);
			expect(h.instances[0].fitBounds).toHaveBeenCalledWith(stopsBounds(t112), {
				padding: MAP_FIT_PADDING_PX,
				animate: false,
			});
			expect(h.instances[0].resize).toHaveBeenCalled();
		});

		it("leaves the view alone after the driver has moved the map", async () => {
			render(() => <TripMap stops={t112} />);
			await waitFor(() => expect(observers).toHaveLength(1));
			const call = h.instances[0].on.mock.calls.find(
				(c) => c[0] === "movestart",
			)!;
			call[1]({ originalEvent: {} });
			resize(600, 600);
			await new Promise((r) => setTimeout(r, MAP_RESIZE_DEBOUNCE_MS + 100));
			expect(h.instances[0].fitBounds).not.toHaveBeenCalled();
		});

		it("disconnects the observer on unmount", async () => {
			const { unmount } = render(() => <TripMap stops={t112} />);
			await waitFor(() => expect(observers).toHaveLength(1));
			unmount();
			expect(observers[0].disconnect).toHaveBeenCalled();
		});
	});
});
