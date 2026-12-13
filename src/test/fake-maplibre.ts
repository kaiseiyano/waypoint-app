// One fake MapLibre and deck.gl overlay for tests. jsdom has no WebGL.
// Use it from a test file with:
//   vi.mock("maplibre-gl", async () => (await import("@/test/fake-maplibre")).maplibreModule);
//   vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
//   vi.mock("@deck.gl/mapbox", async () => (await import("@/test/fake-maplibre")).deckMapboxModule);
// and call `resetFakeMaplibre()` in a beforeEach. Assert on `fake`.
import { vi } from "vitest";

export interface FakeMapInstance {
	options: Record<string, any>;
	addControl: ReturnType<typeof vi.fn>;
	fitBounds: ReturnType<typeof vi.fn>;
	resize: ReturnType<typeof vi.fn>;
	on: ReturnType<typeof vi.fn>;
	remove: ReturnType<typeof vi.fn>;
}

export const fake = {
	instances: [] as FakeMapInstance[],
	overlays: [] as { props: unknown; setProps: ReturnType<typeof vi.fn> }[],
	navs: [] as { options: unknown }[],
	workerUrls: [] as { url: string; mapsBefore: number }[],
	/** Make `new Map()` throw, as it does without WebGL. */
	throwOnNew: false,
};

export function resetFakeMaplibre() {
	fake.instances.length = 0;
	fake.overlays.length = 0;
	fake.navs.length = 0;
	fake.workerUrls.length = 0;
	fake.throwOnNew = false;
}

class FakeMap implements FakeMapInstance {
	options: Record<string, any>;
	addControl = vi.fn();
	fitBounds = vi.fn();
	resize = vi.fn();
	on = vi.fn();
	remove = vi.fn();
	touchZoomRotate = { disableRotation: vi.fn() };
	constructor(options: Record<string, any>) {
		if (fake.throwOnNew) throw new Error("no WebGL");
		this.options = options;
		fake.instances.push(this);
	}
}

class FakeNav {
	options: unknown;
	constructor(options: unknown) {
		this.options = options;
		fake.navs.push(this);
	}
}

const setWorkerUrl = (url: string) => {
	fake.workerUrls.push({ url, mapsBefore: fake.instances.length });
};

export const maplibreModule = {
	default: { Map: FakeMap, NavigationControl: FakeNav, setWorkerUrl },
	Map: FakeMap,
	NavigationControl: FakeNav,
	setWorkerUrl,
};

class FakeOverlay {
	props: unknown;
	setProps = vi.fn();
	constructor(props: unknown) {
		this.props = props;
		fake.overlays.push(this);
	}
}

export const deckMapboxModule = { MapboxOverlay: FakeOverlay };
