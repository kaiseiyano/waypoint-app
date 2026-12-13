import type { Layer } from "@deck.gl/core";
import type { MapboxOverlay } from "@deck.gl/mapbox";
import type { Map as MapLibreMap } from "maplibre-gl";
import {
	createEffect,
	createSignal,
	createUniqueId,
	onSettled,
	Show,
} from "solid-js";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
	MAP_DEFAULT_CENTER,
	MAP_DEFAULT_ZOOM,
	MAP_FIT_PADDING_PX,
	MAP_REFIT_DURATION_MS,
	MAP_RESIZE_DEBOUNCE_MS,
} from "@/lib/constants";
import { isBaseMapFetchError, routeSummary, stopsBounds } from "@/lib/map";
import type { StopView } from "@/lib/schedule";
import { cn } from "@/lib/utils";

type Status = "loading" | "ready" | "failed";

/** Plain copy that reads every field the layers use, so the effect re-runs when a stop changes in place. */
function copyStops(stops: StopView[]): StopView[] {
	return stops.map((s) => ({ ...s, place: { ...s.place } }));
}

function prefersReducedMotion(): boolean {
	return (
		typeof window !== "undefined" &&
		typeof window.matchMedia === "function" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

/** Options for a refit after the initial view: animated, unless the user asked for less motion. */
function refitOptions() {
	return {
		padding: MAP_FIT_PADDING_PX,
		animate: !prefersReducedMotion(),
		duration: MAP_REFIT_DURATION_MS,
	};
}

/** Refit with no animation, after the container itself changed size. */
function resizeFitOptions() {
	return { padding: MAP_FIT_PADDING_PX, animate: false };
}

/** Centred message over the map: an icon or spinner plus text, at a readable size. */
function MapNotice(props: { kind: "loading" | "failed" | "empty" }) {
	return (
		<div
			role="status"
			class="absolute inset-0 z-10 flex items-center justify-center gap-3 bg-muted px-6 text-center text-base text-foreground"
		>
			{props.kind === "loading" ? (
				<Spinner
					role="presentation"
					aria-hidden="true"
					class="size-6 shrink-0 motion-reduce:animate-none"
				/>
			) : (
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
					class="size-6 shrink-0"
				>
					<circle cx="12" cy="12" r="10" />
					<line x1="12" x2="12" y1="8" y2="12" />
					<line x1="12" x2="12.01" y1="16" y2="16" />
				</svg>
			)}
			<span>
				{props.kind === "failed"
					? "Map unavailable. Every stop is in the list below."
					: props.kind === "empty"
						? "No stops to show on the map."
						: "Loading map…"}
			</span>
		</div>
	);
}

/**
 * Today's trip on a base map. The browser-only libraries (and map-layers) are imported inside onSettled.
 * The caller sets the size through `class` (height, aspect ratio, max height); this component has none.
 */
export function TripMap(props: { stops: StopView[]; class?: string }) {
	let container!: HTMLDivElement;
	let map: MapLibreMap | undefined;
	let overlay: MapboxOverlay | undefined;
	let buildTripLayers: ((stops: StopView[]) => Layer[]) | undefined;
	let drawn = false;
	let resizeTimer: ReturnType<typeof setTimeout> | undefined;
	let resizeObserver: ResizeObserver | undefined;
	const [status, setStatus] = createSignal<Status>("loading");
	// True once the driver has panned or zoomed away from the fitted view.
	const [moved, setMoved] = createSignal(false);
	const summaryId = createUniqueId();

	// Sync Solid -> deck.gl. Compute tracks the status and the stops; apply only pushes.
	createEffect(
		() => ({ status: status(), stops: copyStops(props.stops) }),
		({ status, stops }) => {
			if (status !== "ready" || !map || !overlay || !buildTripLayers) return;
			overlay.setProps({ layers: buildTripLayers(stops) });
			const bounds = stopsBounds(stops);
			// The map starts on the first stops' bounds; only later changes refit.
			if (drawn && bounds) {
				map.fitBounds(bounds, refitOptions());
				setMoved(false);
			}
			drawn = true;
		},
	);

	onSettled(() => {
		let disposed = false;

		void (async () => {
			try {
				const [maplibre, deck, layers, style, worker] = await Promise.all([
					import("maplibre-gl"),
					import("@deck.gl/mapbox"),
					import("@/lib/map-layers"),
					import("@/lib/map-style"),
					// maplibre-gl 6 builds its worker's file name at runtime, which Vite can't see, so it
					// neither bundles nor serves it and vector tiles never decode. Emit it as an asset
					// (the worker file is self-contained) and hand MapLibre its URL.
					import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
					import("maplibre-gl/dist/maplibre-gl.css"),
				]);
				if (disposed) return;
				maplibre.setWorkerUrl(worker.default);
				const bounds = stopsBounds(props.stops);
				const m = new maplibre.Map({
					container,
					style: style.MAP_STYLE,
					...(bounds
						? { bounds, fitBoundsOptions: { padding: MAP_FIT_PADDING_PX } }
						: { center: MAP_DEFAULT_CENTER, zoom: MAP_DEFAULT_ZOOM }),
					bearing: 0,
					pitch: 0,
					// One finger scrolls the page, two move the map; on desktop the wheel scrolls the page and Ctrl or Cmd + wheel zooms.
					cooperativeGestures: true,
					dragRotate: false,
					pitchWithRotate: false,
					touchPitch: false,
				});
				map = m;
				m.touchZoomRotate.disableRotation();
				// Offline tile and glyph failures show the background and the route; they are not errors.
				m.on("error", (e) => {
					if (isBaseMapFetchError(e as { sourceId?: string; error?: unknown }))
						return;
					console.warn("Map error", e.error);
				});
				overlay = new deck.MapboxOverlay({ layers: [] });
				buildTripLayers = layers.buildTripLayers;
				m.addControl(overlay);
				m.addControl(
					new maplibre.NavigationControl({ showCompass: false }),
					"bottom-right",
				);
				// Only the driver's own panning and zooming (they carry an originalEvent) offer "Show whole route".
				m.on("movestart", (e) => {
					if ((e as { originalEvent?: unknown }).originalEvent) setMoved(true);
				});
				// When the container changes size (layout settling, rotating a phone, a breakpoint)
				// MapLibre resizes its canvas but keeps the zoom, so refit, unless the driver moved the map.
				if (typeof ResizeObserver !== "undefined") {
					let lastW = container.clientWidth;
					let lastH = container.clientHeight;
					resizeObserver = new ResizeObserver((entries) => {
						const rect = entries[entries.length - 1]?.contentRect;
						if (!rect || (rect.width === lastW && rect.height === lastH))
							return;
						lastW = rect.width;
						lastH = rect.height;
						clearTimeout(resizeTimer);
						resizeTimer = setTimeout(() => {
							if (disposed || !map || moved()) return;
							const b = stopsBounds(props.stops);
							if (!b) return;
							map.resize();
							map.fitBounds(b, resizeFitOptions());
						}, MAP_RESIZE_DEBOUNCE_MS);
					});
					resizeObserver.observe(container);
				}
				setStatus("ready");
			} catch (err) {
				console.warn("Map unavailable", err);
				try {
					map?.remove();
				} catch {
					// ignore a half-built map
				}
				map = undefined;
				if (!disposed) setStatus("failed");
			}
		})();

		return () => {
			disposed = true;
			clearTimeout(resizeTimer);
			resizeObserver?.disconnect();
			resizeObserver = undefined;
			map?.remove();
			map = undefined;
		};
	});

	function showWholeRoute() {
		const bounds = stopsBounds(props.stops);
		if (!map || !bounds) return;
		map.fitBounds(bounds, refitOptions());
		setMoved(false);
	}

	return (
		<div
			role="region"
			aria-label="Route map"
			aria-describedby={summaryId}
			class={cn("trip-map relative w-full overflow-hidden border", props.class)}
		>
			{/* Sized by height, not `absolute inset-0`: maplibre-gl.css (unlayered) sets
			    `.maplibregl-map { position: relative }`, which beats Tailwind's layered
			    utilities, so an absolutely positioned container collapses to 0 px. */}
			<div ref={container} class="size-full" />
			<p id={summaryId} class="sr-only">
				{routeSummary(props.stops)}
			</p>
			<Show when={status() === "ready" && moved()}>
				<Button
					variant="outline"
					class="absolute top-2 left-2 z-10 h-11 px-4 text-base"
					onClick={showWholeRoute}
				>
					Show whole route
				</Button>
			</Show>
			<Show when={status() !== "ready"}>
				<MapNotice kind={status() === "failed" ? "failed" : "loading"} />
			</Show>
			<Show when={status() === "ready" && props.stops.length === 0}>
				<MapNotice kind="empty" />
			</Show>
		</div>
	);
}
