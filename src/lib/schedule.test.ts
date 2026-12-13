import { describe, expect, it } from "vitest";
import { conventionalSchedule, waypointSchedule } from "./api/fixtures";
import type { ScheduledTrip } from "./domain";
import { isWaypointStop, selectTrip, toTripView } from "./schedule";

const waypoint = () => toTripView(waypointSchedule.trips[0]);
const conventional = () => toTripView(conventionalSchedule.trips[0]);

describe("toTripView: waypoint trip T-112", () => {
	it("copies id and method and numbers the stops from 1", () => {
		const view = waypoint();
		expect(view.id).toBe("T-112");
		expect(view.method).toBe("waypoint");
		expect(view.stops.map((s) => s.id)).toEqual([
			"ST-112-1",
			"ST-112-2",
			"ST-112-3",
			"ST-112-4",
		]);
		expect(view.stops.map((s) => s.sequence)).toEqual([1, 2, 3, 4]);
	});
	it("names the stop kinds start, pickup, dropoff and end", () => {
		expect(waypoint().stops.map((s) => s.kind)).toEqual([
			"start",
			"pickup",
			"dropoff",
			"end",
		]);
	});
	it("describes each action as verb, cargo and pallets", () => {
		const [first, second, third, fourth] = waypoint().stops;
		expect(first.actions).toEqual([
			{
				type: "load",
				bookingId: "B-0412",
				cargo: "Auto parts",
				pallets: 2,
				text: "Load Auto parts (2 pallets)",
			},
		]);
		expect(second.actions[0].text).toBe("Load Peaches (1 pallet)");
		expect(third.actions[0].text).toBe("Unload Auto parts (2 pallets)");
		expect(fourth.actions[0].text).toBe("Unload Peaches (1 pallet)");
	});
	it("uses the action text as the summary of a single-action stop", () => {
		expect(waypoint().stops.map((s) => s.summary)).toEqual([
			"Load Auto parts (2 pallets)",
			"Load Peaches (1 pallet)",
			"Unload Auto parts (2 pallets)",
			"Unload Peaches (1 pallet)",
		]);
	});
	it("gives the incoming leg of every stop but the first", () => {
		const stops = waypoint().stops;
		expect(stops[0].incomingLeg).toBeUndefined();
		expect("incomingLeg" in stops[0]).toBe(false);
		expect(stops.slice(1).map((s) => s.incomingLeg)).toEqual([
			{ distanceMeters: 71000, travelSeconds: 3300 },
			{ distanceMeters: 181000, travelSeconds: 9600 },
			{ distanceMeters: 65000, travelSeconds: 3300 },
		]);
	});
	it("counts the pallets on board after each stop", () => {
		expect(waypoint().stops.map((s) => s.palletsOnBoard)).toEqual([2, 3, 1, 0]);
	});
	it("keeps place and times of each stop", () => {
		const second = waypoint().stops[1];
		expect(second.place).toEqual({
			name: "Hakusan base",
			lngLat: [137.341, 36.765],
		});
		expect(second.arrivesAt).toBe("2026-12-12T06:55:00Z");
		expect(second.departsAt).toBe("2026-12-12T07:05:00Z");
	});
	it("totals the trip", () => {
		const view = waypoint();
		expect(view.origin.name).toBe("Kanazawa depot");
		expect(view.destination.name).toBe("Niigata market");
		expect(view.departsAt).toBe("2026-12-12T06:00:00Z");
		expect(view.arrivesAt).toBe("2026-12-12T10:50:00Z");
		expect(view.distanceMeters).toBe(71000 + 181000 + 65000);
		expect(view.travelSeconds).toBe(3300 + 9600 + 3300);
		expect(view.peakPallets).toBe(3);
		expect(view.bookingCount).toBe(2);
	});
});

describe("toTripView: conventional trip T-107", () => {
	it("has only a start and an end", () => {
		const view = conventional();
		expect(view.method).toBe("conventional");
		expect(view.stops.map((s) => s.kind)).toEqual(["start", "end"]);
		expect(view.stops.map((s) => s.summary)).toEqual([
			"Load Dairy (5 pallets)",
			"Unload Dairy (5 pallets)",
		]);
		expect(view.stops.map((s) => s.palletsOnBoard)).toEqual([5, 0]);
	});
	it("totals the trip", () => {
		const view = conventional();
		expect(view.origin.name).toBe("Kanazawa depot");
		expect(view.destination.name).toBe("Nagaoka");
		expect(view.departsAt).toBe("2026-12-12T05:00:00Z");
		expect(view.arrivesAt).toBe("2026-12-12T08:30:00Z");
		expect(view.distanceMeters).toBe(248000);
		expect(view.travelSeconds).toBe(12600);
		expect(view.peakPallets).toBe(5);
		expect(view.bookingCount).toBe(1);
	});
});

describe("toTripView: edge cases", () => {
	const place = (name: string) => ({
		name,
		lngLat: [137, 36] as [number, number],
	});
	const stop = (
		n: number,
		actions: ScheduledTrip["stops"][number]["actions"],
		incomingLeg?: { distanceMeters: number; travelSeconds: number },
	): ScheduledTrip["stops"][number] => ({
		id: `ST-${n}`,
		place: place(`P${n}`),
		arrivesAt: "2026-12-12T05:00:00Z",
		departsAt: "2026-12-12T05:10:00Z",
		actions,
		...(incomingLeg ? { incomingLeg } : {}),
	});

	it("calls a middle stop with both loads and unloads a handover", () => {
		const trip: ScheduledTrip = {
			id: "T-1",
			method: "waypoint",
			loads: {
				A: { cargo: "Apples", pallets: 2 },
				P: { cargo: "Peaches", pallets: 1 },
			},
			stops: [
				stop(1, [{ type: "load", bookingId: "A" }]),
				stop(
					2,
					[
						{ type: "unload", bookingId: "A" },
						{ type: "load", bookingId: "P" },
					],
					{ distanceMeters: 1000, travelSeconds: 60 },
				),
				stop(3, [{ type: "unload", bookingId: "P" }], {
					distanceMeters: 2000,
					travelSeconds: 120,
				}),
			],
		};
		const view = toTripView(trip);
		expect(view.stops.map((s) => s.kind)).toEqual(["start", "handover", "end"]);
		expect(view.stops[1].summary).toBe(
			"Unload Apples (2 pallets) · Load Peaches (1 pallet)",
		);
		expect(view.stops[1].palletsOnBoard).toBe(1);
		expect(view.peakPallets).toBe(2);
	});
	it("joins several actions of one stop with a middle dot", () => {
		const trip: ScheduledTrip = {
			id: "T-2",
			method: "waypoint",
			loads: {
				A: { cargo: "Auto parts", pallets: 2 },
				P: { cargo: "Peaches", pallets: 1 },
			},
			stops: [
				stop(1, [
					{ type: "load", bookingId: "A" },
					{ type: "load", bookingId: "P" },
				]),
				stop(2, [
					{ type: "unload", bookingId: "A" },
					{ type: "unload", bookingId: "P" },
				]),
			],
		};
		const view = toTripView(trip);
		expect(view.stops[0].summary).toBe(
			"Load Auto parts (2 pallets) · Load Peaches (1 pallet)",
		);
		expect(view.stops[0].palletsOnBoard).toBe(3);
	});
	it("calls a middle stop with no actions a pickup", () => {
		// Array#every is true for an empty list, so a bare middle stop reads as a pickup.
		const trip: ScheduledTrip = {
			id: "T-3",
			method: "waypoint",
			loads: {},
			stops: [stop(1, []), stop(2, []), stop(3, [])],
		};
		const view = toTripView(trip);
		expect(view.stops[1].kind).toBe("pickup");
		expect(view.stops[1].summary).toBe("");
		expect(view.bookingCount).toBe(0);
		expect(view.peakPallets).toBe(0);
	});
	it("falls back to the booking id and 0 pallets when the load is unknown", () => {
		const trip: ScheduledTrip = {
			id: "T-4",
			method: "conventional",
			loads: {},
			stops: [stop(1, [{ type: "load", bookingId: "B-9" }]), stop(2, [])],
		};
		const view = toTripView(trip);
		expect(view.stops[0].actions[0]).toMatchObject({
			cargo: "B-9",
			pallets: 0,
			text: "Load B-9 (0 pallets)",
		});
	});
	it("sums fractional pallets without floating-point noise", () => {
		const trip: ScheduledTrip = {
			id: "T-5",
			method: "waypoint",
			loads: {
				A: { cargo: "A", pallets: 0.1 },
				B: { cargo: "B", pallets: 0.2 },
			},
			stops: [
				stop(1, [
					{ type: "load", bookingId: "A" },
					{ type: "load", bookingId: "B" },
				]),
				stop(2, [
					{ type: "unload", bookingId: "A" },
					{ type: "unload", bookingId: "B" },
				]),
			],
		};
		const view = toTripView(trip);
		expect(view.stops[0].palletsOnBoard).toBe(0.3);
		expect(view.peakPallets).toBe(0.3);
		expect(view.stops[1].palletsOnBoard).toBe(0);
	});
	it("does not share leg objects with the input or change the input", () => {
		const input = waypointSchedule.trips[0];
		const before = JSON.stringify(input);
		const view = toTripView(input);
		expect(view.stops[1].incomingLeg).not.toBe(input.stops[1].incomingLeg);
		expect(JSON.stringify(input)).toBe(before);
	});
});

describe("isWaypointStop", () => {
	it("is true for the stops between the first and the last", () => {
		expect(isWaypointStop("pickup")).toBe(true);
		expect(isWaypointStop("dropoff")).toBe(true);
		expect(isWaypointStop("handover")).toBe(true);
	});
	it("is false for the first and last stop", () => {
		expect(isWaypointStop("start")).toBe(false);
		expect(isWaypointStop("end")).toBe(false);
	});
});

describe("selectTrip", () => {
	const trips = [{ id: "T-1" }, { id: "T-2" }, { id: "T-3" }];

	it("finds the trip with the given id", () => {
		expect(selectTrip(trips, "T-2")).toBe(trips[1]);
	});
	it("falls back to the first trip when the id is gone", () => {
		expect(selectTrip(trips, "T-99")).toBe(trips[0]);
	});
	it("falls back to the first trip when no id was chosen", () => {
		expect(selectTrip(trips, null)).toBe(trips[0]);
		expect(selectTrip(trips, undefined)).toBe(trips[0]);
	});
	it("returns null when there are no trips", () => {
		expect(selectTrip([], "T-1")).toBeNull();
		expect(selectTrip([], null)).toBeNull();
		expect(selectTrip([], undefined)).toBeNull();
	});
});
