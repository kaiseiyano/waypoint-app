import { describe, expect, it } from "vitest";
import { hakusanWarehouse } from "./api/fixtures";
import type { WarehouseInput } from "./domain";
import { STORED_PLACE } from "./places";
import {
	checkWarehouseInput,
	emptyWarehouseForm,
	hasWarehouseErrors,
	parseWarehouseForm,
	toWarehouseFormValues,
	WAREHOUSE_CODE_MAX,
	type WarehouseFormValues,
} from "./warehouse";

function validForm(
	overrides: Partial<WarehouseFormValues> = {},
): WarehouseFormValues {
	return {
		warehouseId: "WH-hakusan",
		name: "Hakusan base",
		place: "hakusan",
		capacityPallets: "80",
		vacancies: [
			{
				startsAt: "2026-12-12T13:00",
				endsAt: "2026-12-12T18:00",
				availablePallets: "12.5",
			},
		],
		...overrides,
	};
}

function errorsOf(values: WarehouseFormValues, existingIds?: string[]) {
	const result = parseWarehouseForm(values, { existingIds });
	if (result.ok) throw new Error("expected the form to be rejected");
	return result.errors;
}

describe("emptyWarehouseForm", () => {
	it("starts blank with one empty vacancy row", () => {
		expect(emptyWarehouseForm()).toEqual({
			warehouseId: "",
			name: "",
			place: "",
			capacityPallets: "",
			vacancies: [{ startsAt: "", endsAt: "", availablePallets: "" }],
		});
	});
	it("returns a fresh object each time", () => {
		expect(emptyWarehouseForm().vacancies).not.toBe(
			emptyWarehouseForm().vacancies,
		);
	});
	it("asks for every required field", () => {
		const errors = errorsOf(emptyWarehouseForm());
		expect(errors.warehouseId).toBe("Enter a code for this warehouse.");
		expect(errors.name).toBe("Enter the warehouse's name.");
		expect(errors.place).toBe("Choose where the warehouse is.");
		expect(errors.capacityPallets).toBe("Enter how many pallets it holds.");
		expect(errors.vacancies).toBeUndefined();
	});
});

describe("parseWarehouseForm", () => {
	it("turns a valid form into the API input, JST to UTC", () => {
		const result = parseWarehouseForm(validForm());
		expect(result).toEqual({
			ok: true,
			warehouseId: "WH-hakusan",
			input: {
				place: { name: "Hakusan base", lngLat: [137.341, 36.765] },
				capacityPallets: 80,
				vacancies: [
					{
						startsAt: "2026-12-12T04:00:00Z",
						endsAt: "2026-12-12T09:00:00Z",
						availablePallets: 12.5,
					},
				],
			},
		});
	});
	it("trims the code and the name", () => {
		const result = parseWarehouseForm(
			validForm({ warehouseId: "  WH-1  ", name: "  Depot  " }),
		);
		expect(result.ok && result.warehouseId).toBe("WH-1");
		expect(result.ok && result.input.place.name).toBe("Depot");
	});
	it("accepts a warehouse with no vacancy rows or only blank ones", () => {
		for (const vacancies of [
			[],
			[{ startsAt: "", endsAt: "", availablePallets: " " }],
		]) {
			const result = parseWarehouseForm(validForm({ vacancies }));
			expect(result.ok && result.input.vacancies).toEqual([]);
		}
	});

	describe("code", () => {
		it("rejects characters outside letters, numbers, hyphen and underscore", () => {
			for (const code of ["WH hakusan", "WH/1", "倉庫", "a.b"]) {
				expect(errorsOf(validForm({ warehouseId: code })).warehouseId).toBe(
					"Use letters, numbers, hyphens or underscores, like WH-hakusan.",
				);
			}
		});
		it("accepts letters, numbers, hyphens and underscores", () => {
			expect(parseWarehouseForm(validForm({ warehouseId: "wh_A-9" })).ok).toBe(
				true,
			);
		});
		it("allows exactly WAREHOUSE_CODE_MAX characters and rejects one more", () => {
			expect(
				parseWarehouseForm(
					validForm({ warehouseId: "a".repeat(WAREHOUSE_CODE_MAX) }),
				).ok,
			).toBe(true);
			expect(
				errorsOf(validForm({ warehouseId: "a".repeat(WAREHOUSE_CODE_MAX + 1) }))
					.warehouseId,
			).toBe(`Use ${WAREHOUSE_CODE_MAX} characters or fewer.`);
		});
		it("rejects a duplicate code only when existingIds is given", () => {
			expect(parseWarehouseForm(validForm()).ok).toBe(true);
			expect(
				parseWarehouseForm(validForm(), { existingIds: ["WH-other"] }).ok,
			).toBe(true);
			expect(
				errorsOf(validForm(), ["WH-other", "WH-hakusan"]).warehouseId,
			).toBe("You already have a warehouse with this code.");
		});
		it("compares the trimmed code with existingIds", () => {
			expect(
				errorsOf(validForm({ warehouseId: " WH-hakusan " }), ["WH-hakusan"])
					.warehouseId,
			).toBe("You already have a warehouse with this code.");
		});
	});

	describe("name and place", () => {
		it("rejects a blank name", () => {
			expect(errorsOf(validForm({ name: "   " })).name).toBe(
				"Enter the warehouse's name.",
			);
		});
		it("rejects an empty or unknown place", () => {
			expect(errorsOf(validForm({ place: "" })).place).toBe(
				"Choose where the warehouse is.",
			);
			expect(errorsOf(validForm({ place: "atlantis" })).place).toBe(
				"Choose where the warehouse is.",
			);
		});
		it("accepts a stored place that is not a known one", () => {
			const storedPlace = {
				name: "Tokyo",
				lngLat: [139.7, 35.68] as [number, number],
			};
			const result = parseWarehouseForm(
				validForm({ place: STORED_PLACE, storedPlace }),
			);
			expect(result.ok && result.input.place).toEqual({
				name: "Hakusan base",
				lngLat: [139.7, 35.68],
			});
		});
		it("rejects STORED_PLACE without a stored place", () => {
			expect(errorsOf(validForm({ place: STORED_PLACE })).place).toBe(
				"Choose where the warehouse is.",
			);
		});
	});

	describe("capacity", () => {
		it("accepts whole and decimal numbers", () => {
			for (const [text, n] of [
				["80", 80],
				["12.5", 12.5],
				[".5", 0.5],
				[" 7 ", 7],
			] as const) {
				const result = parseWarehouseForm(
					validForm({ capacityPallets: text, vacancies: [] }),
				);
				expect(result.ok && result.input.capacityPallets).toBe(n);
			}
		});
		it("asks for a value when blank", () => {
			expect(
				errorsOf(validForm({ capacityPallets: " " })).capacityPallets,
			).toBe("Enter how many pallets it holds.");
		});
		it("rejects zero, negatives and non-numbers", () => {
			for (const text of ["0", "0.0", "-3", "abc", "1,5", "1e3"]) {
				expect(
					errorsOf(validForm({ capacityPallets: text })).capacityPallets,
				).toBe("Use a number above 0.");
			}
		});
	});

	describe("vacancy rows", () => {
		const row = (
			startsAt: string,
			endsAt: string,
			availablePallets: string,
		) => ({
			startsAt,
			endsAt,
			availablePallets,
		});

		it("ignores blank rows anywhere in the list", () => {
			const blank = row("", "", "");
			const result = parseWarehouseForm(
				validForm({
					vacancies: [
						blank,
						row("2026-12-12T13:00", "2026-12-12T18:00", "10"),
						blank,
					],
				}),
			);
			expect(result.ok && result.input.vacancies).toHaveLength(1);
		});
		it("keeps row errors lined up with the original rows when blanks are skipped", () => {
			const errors = errorsOf(
				validForm({
					vacancies: [row("", "", ""), row("2026-12-12T13:00", "", "")],
				}),
			);
			expect(errors.vacancies).toEqual([
				{},
				{
					endsAt: "Choose when it ends.",
					availablePallets: "Enter the free pallet spaces.",
				},
			]);
		});
		it("reports each problem on its own field", () => {
			const errors = errorsOf(
				validForm({
					vacancies: [row("nope", "2026-12-12T18:00", "x")],
				}),
			);
			expect(errors.vacancies?.[0]).toEqual({
				startsAt: "Enter a date and time.",
				availablePallets: "Enter a number, like 12.5.",
			});
		});
		it("rejects an end that is not after the start", () => {
			const errors = errorsOf(
				validForm({
					vacancies: [row("2026-12-12T18:00", "2026-12-12T13:00", "5")],
				}),
			);
			expect(errors.vacancies?.[0].endsAt).toBe("End must be after start.");
		});
		it("rejects overlapping windows on the later one but allows touching", () => {
			const overlapping = errorsOf(
				validForm({
					vacancies: [
						row("2026-12-12T13:00", "2026-12-12T16:00", "5"),
						row("2026-12-12T15:00", "2026-12-12T18:00", "5"),
					],
				}),
			);
			expect(overlapping.vacancies).toEqual([
				{},
				{ startsAt: "This overlaps another window." },
			]);
			const touching = parseWarehouseForm(
				validForm({
					vacancies: [
						row("2026-12-12T13:00", "2026-12-12T15:00", "5"),
						row("2026-12-12T15:00", "2026-12-12T18:00", "6"),
					],
				}),
			);
			expect(touching.ok).toBe(true);
		});
		it("allows free pallets from 0 up to the capacity", () => {
			for (const free of ["0", "80", "79.5"]) {
				const result = parseWarehouseForm(
					validForm({
						vacancies: [row("2026-12-12T13:00", "2026-12-12T18:00", free)],
					}),
				);
				expect(result.ok && result.input.vacancies[0].availablePallets).toBe(
					Number(free),
				);
			}
		});
		it("rejects free pallets above the capacity", () => {
			const errors = errorsOf(
				validForm({
					vacancies: [row("2026-12-12T13:00", "2026-12-12T18:00", "80.5")],
				}),
			);
			expect(errors.vacancies?.[0].availablePallets).toBe(
				"This is more than the warehouse holds.",
			);
		});
		it("rejects negative free pallets as not a number", () => {
			const errors = errorsOf(
				validForm({
					vacancies: [row("2026-12-12T13:00", "2026-12-12T18:00", "-1")],
				}),
			);
			expect(errors.vacancies?.[0].availablePallets).toBe(
				"Enter a number, like 12.5.",
			);
		});
		it("skips the capacity comparison while the capacity itself is invalid", () => {
			const errors = errorsOf(
				validForm({
					capacityPallets: "abc",
					vacancies: [row("2026-12-12T13:00", "2026-12-12T18:00", "500")],
				}),
			);
			expect(errors.capacityPallets).toBe("Use a number above 0.");
			expect(errors.vacancies).toBeUndefined();
		});
	});
});

describe("toWarehouseFormValues", () => {
	it("fills the form from a saved warehouse, times in JST", () => {
		expect(toWarehouseFormValues(hakusanWarehouse)).toEqual({
			warehouseId: "WH-hakusan",
			name: "Hakusan base",
			place: "hakusan",
			storedPlace: hakusanWarehouse.place,
			capacityPallets: "80",
			vacancies: [
				{
					startsAt: "2026-12-12T13:00",
					endsAt: "2026-12-12T18:00",
					availablePallets: "12.5",
				},
			],
		});
	});
	it("uses STORED_PLACE for a place that is not known", () => {
		const form = toWarehouseFormValues({
			...hakusanWarehouse,
			place: { name: "Tokyo", lngLat: [139.7, 35.68] },
		});
		expect(form.place).toBe(STORED_PLACE);
		expect(form.storedPlace).toEqual({ name: "Tokyo", lngLat: [139.7, 35.68] });
	});
	it("round-trips back to the saved warehouse, keeping its own place name", () => {
		const result = parseWarehouseForm(toWarehouseFormValues(hakusanWarehouse));
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.warehouseId).toBe(hakusanWarehouse.warehouseId);
		expect(result.input).toEqual({
			place: hakusanWarehouse.place,
			capacityPallets: hakusanWarehouse.capacityPallets,
			vacancies: hakusanWarehouse.vacancies,
		});
	});
	it("round-trips a warehouse with no vacancies as an empty row that is ignored", () => {
		const form = toWarehouseFormValues({ ...hakusanWarehouse, vacancies: [] });
		expect(form.vacancies).toEqual([]);
		const result = parseWarehouseForm(form);
		expect(result.ok && result.input.vacancies).toEqual([]);
	});
});

describe("hasWarehouseErrors", () => {
	it("is false for no errors", () => {
		expect(hasWarehouseErrors({})).toBe(false);
		expect(hasWarehouseErrors({ name: undefined })).toBe(false);
		expect(hasWarehouseErrors({ vacancies: [] })).toBe(false);
		expect(hasWarehouseErrors({ vacancies: [{}, {}] })).toBe(false);
	});
	it("is true for a field error", () => {
		expect(hasWarehouseErrors({ warehouseId: "Bad" })).toBe(true);
	});
	it("is true for an error in any vacancy row", () => {
		expect(hasWarehouseErrors({ vacancies: [{}, { endsAt: "Bad" }] })).toBe(
			true,
		);
	});
});

describe("checkWarehouseInput", () => {
	const valid = (): WarehouseInput => ({
		place: { name: "Hakusan base", lngLat: [137.341, 36.765] },
		capacityPallets: 80,
		vacancies: [
			{
				startsAt: "2026-12-12T04:00:00Z",
				endsAt: "2026-12-12T09:00:00Z",
				availablePallets: 12.5,
			},
		],
	});
	const capacityMessage = "Check warehouse capacity and free pallet counts.";

	it("accepts the spec warehouse", () => {
		const { warehouseId: _id, ...input } = hakusanWarehouse;
		expect(checkWarehouseInput(input)).toBeNull();
		expect(checkWarehouseInput(valid())).toBeNull();
	});
	it("accepts no vacancies and free pallets of 0 or the full capacity", () => {
		expect(checkWarehouseInput({ ...valid(), vacancies: [] })).toBeNull();
		const input = valid();
		input.vacancies[0].availablePallets = 0;
		expect(checkWarehouseInput(input)).toBeNull();
		input.vacancies[0].availablePallets = 80;
		expect(checkWarehouseInput(input)).toBeNull();
	});
	it("checks the place first", () => {
		expect(
			checkWarehouseInput({
				...valid(),
				capacityPallets: 0,
				place: { name: " ", lngLat: [137, 36] },
			}),
		).toBe("A place name is required.");
		expect(
			checkWarehouseInput({
				...valid(),
				place: { name: "X", lngLat: [200, 36] },
			}),
		).toBe("Expected [longitude, latitude] in degrees.");
	});
	it("rejects a capacity that is not positive", () => {
		expect(checkWarehouseInput({ ...valid(), capacityPallets: 0 })).toBe(
			capacityMessage,
		);
		expect(checkWarehouseInput({ ...valid(), capacityPallets: -1 })).toBe(
			capacityMessage,
		);
		expect(checkWarehouseInput({ ...valid(), capacityPallets: NaN })).toBe(
			capacityMessage,
		);
	});
	it("rejects free pallets below 0 or above the capacity", () => {
		const low = valid();
		low.vacancies[0].availablePallets = -0.5;
		expect(checkWarehouseInput(low)).toBe(capacityMessage);
		const high = valid();
		high.vacancies[0].availablePallets = 80.5;
		expect(checkWarehouseInput(high)).toBe(capacityMessage);
	});
	it("applies the window rules last", () => {
		const backwards = valid();
		backwards.vacancies[0].endsAt = backwards.vacancies[0].startsAt;
		expect(checkWarehouseInput(backwards)).toBe(
			"A window must start before it ends.",
		);
		const overlapping = valid();
		overlapping.vacancies.push({
			startsAt: "2026-12-12T08:00:00Z",
			endsAt: "2026-12-12T10:00:00Z",
			availablePallets: 1,
		});
		expect(checkWarehouseInput(overlapping)).toBe(
			"Time windows must not overlap.",
		);
		const touching = valid();
		touching.vacancies.push({
			startsAt: "2026-12-12T09:00:00Z",
			endsAt: "2026-12-12T10:00:00Z",
			availablePallets: 1,
		});
		expect(checkWarehouseInput(touching)).toBeNull();
	});
});
