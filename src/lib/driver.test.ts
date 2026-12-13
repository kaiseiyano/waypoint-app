import { describe, expect, it } from "vitest";
import { demoDriver } from "./api/fixtures";
import type { Driver } from "./domain";
import {
	checkDriver,
	type DriverFormValues,
	emptyDriverForm,
	emptyShiftRow,
	hasDriverErrors,
	isOnShift,
	parseDriverForm,
	toDriverFormValues,
} from "./driver";
import { STORED_PLACE } from "./places";

// demoDriver: shift 05:30Z-12:30Z (14:30-21:30 JST), fix observed 05:35Z.
const at = (iso: string) => new Date(iso);
const DURING = at("2026-12-12T06:00:00Z");

function validForm(
	overrides: Partial<DriverFormValues> = {},
): DriverFormValues {
	return {
		truckType: "dry",
		capacityPallets: "16",
		shifts: [
			{
				startsAt: "2026-12-12T14:30",
				endsAt: "2026-12-12T21:30",
				startPlace: "kanazawa",
			},
		],
		...overrides,
	};
}

function errorsOf(values: DriverFormValues) {
	const result = parseDriverForm(values);
	if (result.ok) throw new Error("expected the form to be rejected");
	return result.errors;
}

const withLocation = (
	observedAt: string,
	lngLat: [number, number] = [136.656, 36.578],
): Driver => ({
	...demoDriver,
	location: { lngLat, observedAt },
});

describe("emptyDriverForm", () => {
	it("starts blank with one empty shift row", () => {
		expect(emptyDriverForm()).toEqual({
			truckType: "",
			capacityPallets: "",
			shifts: [{ startsAt: "", endsAt: "", startPlace: "" }],
		});
		expect(emptyShiftRow()).toEqual({
			startsAt: "",
			endsAt: "",
			startPlace: "",
		});
	});
	it("asks for the truck type and capacity but not for shifts", () => {
		const errors = errorsOf(emptyDriverForm());
		expect(errors.truckType).toBe("Choose your truck type.");
		expect(errors.capacityPallets).toBe(
			"Enter how many pallets your truck carries.",
		);
		expect(errors.shifts).toBeUndefined();
	});
});

describe("parseDriverForm", () => {
	it("turns a valid form into a driver, JST to UTC", () => {
		expect(parseDriverForm(validForm())).toEqual({
			ok: true,
			driver: {
				truckType: "dry",
				capacityPallets: 16,
				availability: [
					{
						startsAt: "2026-12-12T05:30:00Z",
						endsAt: "2026-12-12T12:30:00Z",
						startPlace: { name: "Kanazawa depot", lngLat: [136.656, 36.578] },
					},
				],
			},
		});
	});
	it("never emits a location", () => {
		const result = parseDriverForm(validForm());
		expect(result.ok && "location" in result.driver).toBe(false);
		const fromSaved = parseDriverForm(toDriverFormValues(demoDriver, DURING));
		expect(fromSaved.ok && "location" in fromSaved.driver).toBe(false);
	});
	it("accepts a driver with no shifts or only blank rows", () => {
		for (const shifts of [[], [emptyShiftRow()]]) {
			const result = parseDriverForm(validForm({ shifts }));
			expect(result.ok && result.driver.availability).toEqual([]);
		}
	});
	it("accepts chilled trucks and decimal capacity", () => {
		const result = parseDriverForm(
			validForm({ truckType: "chilled", capacityPallets: " 12.5 " }),
		);
		expect(result.ok && result.driver.truckType).toBe("chilled");
		expect(result.ok && result.driver.capacityPallets).toBe(12.5);
	});

	describe("truck type and capacity", () => {
		it("requires a truck type of dry or chilled", () => {
			expect(errorsOf(validForm({ truckType: "" })).truckType).toBe(
				"Choose your truck type.",
			);
			expect(
				errorsOf(validForm({ truckType: "frozen" as never })).truckType,
			).toBe("Choose your truck type.");
		});
		it("asks for a capacity when blank", () => {
			expect(
				errorsOf(validForm({ capacityPallets: "  " })).capacityPallets,
			).toBe("Enter how many pallets your truck carries.");
		});
		it("rejects zero, negatives and non-numbers", () => {
			for (const text of ["0", "-2", "many", "1,5"]) {
				expect(
					errorsOf(validForm({ capacityPallets: text })).capacityPallets,
				).toBe("Use a number above 0.");
			}
		});
	});

	describe("shift rows", () => {
		it("ignores blank rows but keeps errors on the original row index", () => {
			const errors = errorsOf(
				validForm({
					shifts: [
						emptyShiftRow(),
						{ startsAt: "2026-12-12T14:30", endsAt: "", startPlace: "" },
						emptyShiftRow(),
					],
				}),
			);
			expect(errors.shifts).toEqual([
				{},
				{
					endsAt: "Choose when it ends.",
					startPlace: "Choose where the shift starts.",
				},
				{},
			]);
		});
		it("treats a row with only a start place as not blank", () => {
			const errors = errorsOf(
				validForm({
					shifts: [{ startsAt: "", endsAt: "", startPlace: "kanazawa" }],
				}),
			);
			expect(errors.shifts?.[0]).toEqual({
				startsAt: "Choose when it starts.",
				endsAt: "Choose when it ends.",
			});
		});
		it("rejects an end that is not after the start", () => {
			const errors = errorsOf(
				validForm({
					shifts: [
						{
							startsAt: "2026-12-12T21:30",
							endsAt: "2026-12-12T14:30",
							startPlace: "kanazawa",
						},
					],
				}),
			);
			expect(errors.shifts?.[0]).toEqual({
				endsAt: "End must be after start.",
			});
		});
		it("rejects an unknown start place", () => {
			const errors = errorsOf(
				validForm({
					shifts: [
						{
							startsAt: "2026-12-12T14:30",
							endsAt: "2026-12-12T21:30",
							startPlace: "atlantis",
						},
					],
				}),
			);
			expect(errors.shifts?.[0]).toEqual({
				startPlace: "Choose where the shift starts.",
			});
		});
		it("reports an overlap on the later shift but allows touching shifts", () => {
			const shift = (startsAt: string, endsAt: string) => ({
				startsAt,
				endsAt,
				startPlace: "kanazawa",
			});
			const overlapping = errorsOf(
				validForm({
					shifts: [
						shift("2026-12-12T08:00", "2026-12-12T12:00"),
						shift("2026-12-12T11:00", "2026-12-12T15:00"),
					],
				}),
			);
			expect(overlapping.shifts).toEqual([
				{},
				{ startsAt: "This overlaps another window." },
			]);
			const touching = parseDriverForm(
				validForm({
					shifts: [
						shift("2026-12-12T08:00", "2026-12-12T12:00"),
						shift("2026-12-12T12:00", "2026-12-12T15:00"),
					],
				}),
			);
			expect(touching.ok && touching.driver.availability).toHaveLength(2);
		});
		it("uses a stored start place that is not a known one", () => {
			const storedPlace = {
				name: "Tokyo",
				lngLat: [139.7, 35.68] as [number, number],
			};
			const result = parseDriverForm(
				validForm({
					shifts: [
						{
							startsAt: "2026-12-12T14:30",
							endsAt: "2026-12-12T21:30",
							startPlace: STORED_PLACE,
							storedPlace,
						},
					],
				}),
			);
			expect(result.ok && result.driver.availability[0].startPlace).toEqual(
				storedPlace,
			);
		});
	});
});

describe("toDriverFormValues", () => {
	it("fills the form from a saved driver, times in JST", () => {
		expect(toDriverFormValues(demoDriver, DURING)).toEqual({
			truckType: "dry",
			capacityPallets: "16",
			shifts: [
				{
					startsAt: "2026-12-12T14:30",
					endsAt: "2026-12-12T21:30",
					startPlace: "kanazawa",
					storedPlace: demoDriver.availability[0].startPlace,
				},
			],
		});
	});
	it("round-trips to the saved driver without its location", () => {
		const result = parseDriverForm(toDriverFormValues(demoDriver, DURING));
		const { location: _location, ...saved } = demoDriver;
		expect(result).toEqual({ ok: true, driver: saved });
	});
	it("drops shifts that ended before now", () => {
		const driver: Driver = {
			truckType: "dry",
			capacityPallets: 8,
			availability: [
				{
					startsAt: "2026-12-11T00:00:00Z",
					endsAt: "2026-12-11T09:00:00Z",
					startPlace: { name: "Old", lngLat: [136.656, 36.578] },
				},
				demoDriver.availability[0],
			],
		};
		const form = toDriverFormValues(driver, DURING);
		expect(form.shifts).toHaveLength(1);
		expect(form.shifts[0].startsAt).toBe("2026-12-12T14:30");
	});
	it("keeps a shift that is still running and drops one ending exactly now", () => {
		const running = toDriverFormValues(demoDriver, at("2026-12-12T12:29:59Z"));
		expect(running.shifts[0].startsAt).toBe("2026-12-12T14:30");
		const ended = toDriverFormValues(demoDriver, at("2026-12-12T12:30:00Z"));
		expect(ended.shifts).toEqual([emptyShiftRow()]);
	});
	it("leaves one empty row when there are no shifts left", () => {
		const form = toDriverFormValues(
			{ ...demoDriver, availability: [] },
			DURING,
		);
		expect(form.shifts).toEqual([emptyShiftRow()]);
		expect(parseDriverForm(form).ok).toBe(true);
	});
	it("keeps a stored start place that is not a known place", () => {
		const startPlace = {
			name: "Tokyo yard",
			lngLat: [139.7, 35.68] as [number, number],
		};
		const form = toDriverFormValues(
			{
				...demoDriver,
				availability: [{ ...demoDriver.availability[0], startPlace }],
			},
			DURING,
		);
		expect(form.shifts[0].startPlace).toBe(STORED_PLACE);
		expect(form.shifts[0].storedPlace).toEqual(startPlace);
		const result = parseDriverForm(form);
		expect(result.ok && result.driver.availability[0].startPlace).toEqual(
			startPlace,
		);
	});
});

describe("hasDriverErrors", () => {
	it("is false for no errors, true for any field or row error", () => {
		expect(hasDriverErrors({})).toBe(false);
		expect(hasDriverErrors({ shifts: [{}, {}] })).toBe(false);
		expect(hasDriverErrors({ truckType: "Bad" })).toBe(true);
		expect(hasDriverErrors({ shifts: [{}, { startPlace: "Bad" }] })).toBe(true);
	});
});

describe("isOnShift", () => {
	it("is true when the fix is inside a running shift", () => {
		expect(isOnShift(demoDriver, DURING)).toBe(true);
	});
	it("is false without a location", () => {
		const { location: _location, ...noFix } = demoDriver;
		expect(isOnShift(noFix, DURING)).toBe(false);
	});
	it("is true at the moment the fix was observed and false just before", () => {
		expect(isOnShift(demoDriver, at("2026-12-12T05:35:00Z"))).toBe(true);
		expect(isOnShift(demoDriver, at("2026-12-12T05:34:59Z"))).toBe(false);
	});
	it("includes the shift's start and excludes its end", () => {
		const atStart = withLocation("2026-12-12T05:30:00Z");
		expect(isOnShift(atStart, at("2026-12-12T05:30:00Z"))).toBe(true);
		expect(isOnShift(demoDriver, at("2026-12-12T12:29:59Z"))).toBe(true);
		expect(isOnShift(demoDriver, at("2026-12-12T12:30:00Z"))).toBe(false);
	});
	it("is false when the fix was observed before the shift started", () => {
		expect(isOnShift(withLocation("2026-12-12T05:29:59Z"), DURING)).toBe(false);
	});
	it("is false when the fix and now fall in different shifts", () => {
		const driver: Driver = {
			...demoDriver,
			availability: [
				demoDriver.availability[0],
				{
					startsAt: "2026-12-13T05:30:00Z",
					endsAt: "2026-12-13T12:30:00Z",
					startPlace: demoDriver.availability[0].startPlace,
				},
			],
		};
		expect(isOnShift(driver, at("2026-12-13T06:00:00Z"))).toBe(false);
		expect(isOnShift(driver, DURING)).toBe(true);
	});
	it("is false between shifts", () => {
		expect(isOnShift(demoDriver, at("2026-12-12T20:00:00Z"))).toBe(false);
	});
});

describe("checkDriver", () => {
	it("accepts the spec driver while on shift", () => {
		expect(checkDriver(demoDriver, DURING)).toBeNull();
	});
	it("accepts a driver with no location and no shifts, at any time", () => {
		expect(
			checkDriver(
				{ truckType: "dry", capacityPallets: 1, availability: [] },
				DURING,
			),
		).toBeNull();
	});
	it("rejects a capacity that is not positive", () => {
		expect(checkDriver({ ...demoDriver, capacityPallets: 0 }, DURING)).toBe(
			"Truck capacity must be positive.",
		);
		expect(checkDriver({ ...demoDriver, capacityPallets: -4 }, DURING)).toBe(
			"Truck capacity must be positive.",
		);
	});
	it("checks each shift's start place", () => {
		const driver: Driver = {
			...demoDriver,
			availability: [
				{
					...demoDriver.availability[0],
					startPlace: { name: " ", lngLat: [136.656, 36.578] },
				},
			],
		};
		expect(checkDriver(driver, DURING)).toBe("A place name is required.");
		const outOfRange: Driver = {
			...demoDriver,
			availability: [
				{
					...demoDriver.availability[0],
					startPlace: { name: "X", lngLat: [136.656, 95] },
				},
			],
		};
		expect(checkDriver(outOfRange, DURING)).toBe(
			"Expected [longitude, latitude] in degrees.",
		);
	});
	it("rejects a location outside the valid coordinate range", () => {
		expect(
			checkDriver(withLocation("2026-12-12T05:35:00Z", [200, 36]), DURING),
		).toBe("Expected [longitude, latitude] in degrees.");
	});
	it("rejects a location observed in the future", () => {
		expect(checkDriver(demoDriver, at("2026-12-12T05:00:00Z"))).toBe(
			"Location must be observed during the current shift and cannot be in the future.",
		);
		expect(checkDriver(withLocation("2026-12-12T07:00:00Z"), DURING)).toBe(
			"Location must be observed during the current shift and cannot be in the future.",
		);
	});
	it("rejects a location when no shift is running", () => {
		expect(checkDriver(demoDriver, at("2026-12-12T13:00:00Z"))).toBe(
			"Location must be observed during the current shift and cannot be in the future.",
		);
	});
	it("checks the location before the shift windows", () => {
		const driver: Driver = {
			...withLocation("2026-12-12T05:35:00Z"),
			availability: [
				demoDriver.availability[0],
				{ ...demoDriver.availability[0], startsAt: "2026-12-12T10:00:00Z" },
			],
		};
		expect(checkDriver(driver, DURING)).toBe("Time windows must not overlap.");
	});
	it("rejects shifts that end before they start or overlap", () => {
		const shift = demoDriver.availability[0];
		const { location: _location, ...noFix } = demoDriver;
		expect(
			checkDriver(
				{
					...noFix,
					availability: [{ ...shift, startsAt: shift.endsAt }],
				},
				DURING,
			),
		).toBe("A window must start before it ends.");
		expect(
			checkDriver(
				{
					...noFix,
					availability: [
						shift,
						{
							...shift,
							startsAt: "2026-12-12T12:00:00Z",
							endsAt: "2026-12-12T14:00:00Z",
						},
					],
				},
				DURING,
			),
		).toBe("Time windows must not overlap.");
	});
	it("allows shifts that touch", () => {
		const shift = demoDriver.availability[0];
		const { location: _location, ...noFix } = demoDriver;
		expect(
			checkDriver(
				{
					...noFix,
					availability: [
						shift,
						{
							...shift,
							startsAt: shift.endsAt,
							endsAt: "2026-12-12T14:00:00Z",
						},
					],
				},
				DURING,
			),
		).toBeNull();
	});
});
