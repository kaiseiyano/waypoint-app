import { render, screen, waitFor } from "@solidjs/testing-library";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
	instances: [] as {
		options: Record<string, any>;
		addControl: ReturnType<typeof vi.fn>;
		fitBounds: ReturnType<typeof vi.fn>;
		remove: ReturnType<typeof vi.fn>;
	}[],
	overlays: [] as { props: unknown; setProps: ReturnType<typeof vi.fn> }[],
	throwOnNew: false,
}));

vi.mock("maplibre-gl", () => {
	class FakeMap {
		options: Record<string, any>;
		addControl = vi.fn();
		fitBounds = vi.fn();
		on = vi.fn();
		remove = vi.fn();
		touchZoomRotate = { disableRotation: vi.fn() };
		constructor(options: Record<string, any>) {
			if (h.throwOnNew) throw new Error("no WebGL");
			this.options = options;
			h.instances.push(this);
		}
	}
	return { default: { Map: FakeMap }, Map: FakeMap };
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
} from "@/lib/constants";
import { stopsBounds } from "@/lib/map";
import { MAP_BACKGROUND_CSS } from "@/lib/map-colors";
import { TripMap } from "./TripMap";

beforeEach(() => {
	h.instances.length = 0;
	h.overlays.length = 0;
	h.throwOnNew = false;
	vi.spyOn(console, "warn").mockImplementation(() => {});
});

const t112 = defaultFixtures.stops.filter((s) => s.tripId === "T-112");

describe("TripMap", () => {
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
				{ padding: MAP_FIT_PADDING_PX, animate: false },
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
});
