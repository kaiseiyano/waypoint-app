import {
	action,
	createMemo,
	createOptimistic,
	createSignal,
	createStore,
	flush,
	For,
	Show,
} from "solid-js";
import { ErrorSummary, type ErrorSummaryItem } from "@/components/ErrorSummary";
import { FormError } from "@/components/FormError";
import { describedBy, FormField } from "@/components/FormField";
import { PlaceSelect } from "@/components/PlaceSelect";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { Warehouse, WarehouseId, WarehouseInput } from "@/lib/domain";
import { knownPlaceByKey } from "@/lib/places";
import { apiErrorMessage } from "@/lib/view";
import {
	emptyVacancyRow,
	emptyWarehouseForm,
	parseWarehouseForm,
	toWarehouseFormValues,
	WAREHOUSE_CODE_MAX,
	type VacancyRow,
	type WarehouseFormErrors,
	type WarehouseFormValues,
} from "@/lib/warehouse";

const SAVE_FAILED = "The warehouse wasn't saved. Please try again.";

const id = {
	warehouseId: "warehouse-id",
	name: "warehouse-name",
	place: "warehouse-place",
	capacity: "warehouse-capacity",
	vacancy: (i: number, field: keyof VacancyRow) =>
		`warehouse-vacancy-${i}-${field}`,
};

type TopField = "warehouseId" | "name" | "place" | "capacityPallets";
const TOP_FIELDS: [TopField, string][] = [
	["warehouseId", id.warehouseId],
	["name", id.name],
	["place", id.place],
	["capacityPallets", id.capacity],
];

function summaryItems(errors: WarehouseFormErrors): ErrorSummaryItem[] {
	const items: ErrorSummaryItem[] = TOP_FIELDS.flatMap(([field, fieldId]) => {
		const message = errors[field];
		return message ? [{ fieldId, message }] : [];
	});
	errors.vacancies?.forEach((row, i) => {
		for (const field of ["startsAt", "endsAt", "availablePallets"] as const) {
			const message = row?.[field];
			if (message)
				items.push({
					fieldId: id.vacancy(i, field),
					message: `Free space ${i + 1}: ${message}`,
				});
		}
	});
	return items;
}

/**
 * Adds a warehouse (`initial` null) or edits one. Saving replaces the warehouse and all its
 * free-space windows. A new code must not be one of `existingIds`, so adding never replaces.
 */
export function WarehouseForm(props: {
	initial: Warehouse | null;
	existingIds: readonly WarehouseId[];
	onSave: (id: WarehouseId, input: WarehouseInput) => Promise<unknown>;
	onSaved: (id: WarehouseId) => void;
}) {
	const editing = () => props.initial !== null;
	// Follows `initial` (it changes only after a save), and is edited in between.
	const [form, setForm] = createStore<WarehouseFormValues>((draft) => {
		const v = props.initial
			? toWarehouseFormValues(props.initial)
			: emptyWarehouseForm();
		draft.warehouseId = v.warehouseId;
		draft.name = v.name;
		draft.place = v.place;
		draft.storedPlace = v.storedPlace;
		draft.capacityPallets = v.capacityPallets;
		draft.vacancies = v.vacancies;
	}, emptyWarehouseForm());
	const [attempted, setAttempted] = createSignal(false);
	const [pending, setPending] = createOptimistic(false);
	const [error, setError] = createSignal<string | null>(null);
	const [summary, setSummary] = createSignal<ErrorSummaryItem[]>([]);
	let summaryEl: HTMLDivElement | undefined;

	const parse = () =>
		parseWarehouseForm(form, {
			existingIds: editing() ? undefined : props.existingIds,
		});
	const errors = createMemo((): WarehouseFormErrors => {
		const result = parse();
		return result.ok ? {} : result.errors;
	});
	const shown = (field: TopField) =>
		attempted() ? errors()[field] : undefined;
	const rowError = (i: number, field: keyof VacancyRow) =>
		attempted() ? errors().vacancies?.[i]?.[field] : undefined;

	const save = action(function* (
		warehouseId: WarehouseId,
		input: WarehouseInput,
	) {
		setPending(true);
		setError(null);
		try {
			yield props.onSave(warehouseId, input);
			props.onSaved(warehouseId);
		} catch (err) {
			setError(apiErrorMessage(err, SAVE_FAILED));
		}
	});

	const submit = (e: SubmitEvent) => {
		e.preventDefault();
		if (pending()) return;
		setAttempted(true);
		const result = parse();
		if (!result.ok) {
			setSummary(summaryItems(result.errors));
			flush();
			summaryEl?.focus();
			return;
		}
		setSummary([]);
		void save(result.warehouseId, result.input);
	};

	const setTop = (
		field: "warehouseId" | "name" | "capacityPallets",
		value: string,
	) =>
		setForm((f) => {
			f[field] = value;
		});
	const setRow = (i: number, field: keyof VacancyRow, value: string) =>
		setForm((f) => {
			f.vacancies[i][field] = value;
		});
	/** Choosing a known place names the warehouse after it, unless a name is already there. */
	const choosePlace = (value: string) =>
		setForm((f) => {
			f.place = value;
			const known = knownPlaceByKey(value);
			if (known && !f.name.trim()) f.name = known.name;
		});

	const textInput = (
		field: "warehouseId" | "name" | "capacityPallets",
		fieldId: string,
		hasDescription: boolean,
	) => ({
		id: fieldId,
		"data-field-border": "",
		"data-field-text": "",
		disabled: pending(),
		"aria-invalid": shown(field) ? ("true" as const) : undefined,
		"aria-describedby": describedBy(fieldId, hasDescription, shown(field)),
		// onValueChange, not onInput: a controlled <Input> puts `value` back before onInput runs.
		onValueChange: (value: string) => setTop(field, value),
	});

	return (
		<form
			onSubmit={submit}
			class="flex max-w-2xl flex-col gap-8"
			novalidate
			aria-busy={pending() ? "true" : undefined}
		>
			<Show when={summary().length > 0}>
				<ErrorSummary
					items={summary()}
					title="Please fix these before saving"
					ref={(el) => (summaryEl = el)}
				/>
			</Show>

			<FieldSet>
				<FieldLegend class="data-[variant=legend]:text-lg font-semibold">
					Warehouse
				</FieldLegend>
				<div class="grid gap-4 sm:grid-cols-2">
					<FormField
						id={id.warehouseId}
						label="Code"
						description={
							editing()
								? "The code can't change."
								: "Your own short reference, like WH-hakusan. It can't change later."
						}
						error={shown("warehouseId")}
					>
						<Input
							{...textInput("warehouseId", id.warehouseId, true)}
							autocomplete="off"
							maxlength={WAREHOUSE_CODE_MAX}
							readonly={editing()}
							value={form.warehouseId}
						/>
					</FormField>
					<FormField id={id.name} label="Name" error={shown("name")}>
						<Input {...textInput("name", id.name, false)} value={form.name} />
					</FormField>
				</div>
				<div class="grid gap-4 sm:grid-cols-2">
					<FormField id={id.place} label="Location" error={shown("place")}>
						<PlaceSelect
							id={id.place}
							value={form.place}
							storedPlace={form.storedPlace}
							disabled={pending()}
							invalid={!!shown("place")}
							describedBy={describedBy(id.place, false, shown("place"))}
							onChange={choosePlace}
						/>
					</FormField>
					<FormField
						id={id.capacity}
						label="Capacity in pallets"
						description="Pallet spaces in total."
						error={shown("capacityPallets")}
					>
						<Input
							{...textInput("capacityPallets", id.capacity, true)}
							type="text"
							inputmode="decimal"
							autocomplete="off"
							value={form.capacityPallets}
						/>
					</FormField>
				</div>
			</FieldSet>

			<FieldSet>
				<FieldLegend class="data-[variant=legend]:text-lg font-semibold">
					Free space
				</FieldLegend>
				<p class="text-base text-muted-foreground">
					Japan time. When pallet spaces are free for Waypoint to use. Outside
					these times the warehouse counts as full.
				</p>
				<ol class="flex flex-col gap-4">
					<For each={form.vacancies}>
						{(row, i) => (
							<li class="flex flex-col gap-3 border p-3">
								<div class="flex items-center justify-between gap-2">
									<span class="font-medium">Free space {i() + 1}</span>
									<Button
										type="button"
										variant="ghost"
										class="h-11"
										disabled={pending()}
										onClick={() =>
											setForm((f) => {
												f.vacancies.splice(i(), 1);
											})
										}
									>
										Remove <span class="sr-only">free space {i() + 1}</span>
									</Button>
								</div>
								<div class="grid gap-3 sm:grid-cols-3">
									<For each={WINDOW_FIELDS}>
										{(f) => (
											<FormField
												id={id.vacancy(i(), f.name)}
												label={f.label}
												error={rowError(i(), f.name)}
											>
												<Input
													id={id.vacancy(i(), f.name)}
													data-field-border=""
													data-field-text=""
													type="datetime-local"
													// Uncontrolled: a half-typed date reads as "", and writing that back would clear it.
													defaultValue={row[f.name]}
													disabled={pending()}
													aria-invalid={
														rowError(i(), f.name) ? "true" : undefined
													}
													aria-describedby={describedBy(
														id.vacancy(i(), f.name),
														false,
														rowError(i(), f.name),
													)}
													onInput={(e) =>
														setRow(i(), f.name, e.currentTarget.value)
													}
												/>
											</FormField>
										)}
									</For>
									<FormField
										id={id.vacancy(i(), "availablePallets")}
										label="Free pallets"
										error={rowError(i(), "availablePallets")}
									>
										<Input
											id={id.vacancy(i(), "availablePallets")}
											data-field-border=""
											data-field-text=""
											type="text"
											inputmode="decimal"
											autocomplete="off"
											value={row.availablePallets}
											disabled={pending()}
											aria-invalid={
												rowError(i(), "availablePallets") ? "true" : undefined
											}
											aria-describedby={describedBy(
												id.vacancy(i(), "availablePallets"),
												false,
												rowError(i(), "availablePallets"),
											)}
											onValueChange={(value) =>
												setRow(i(), "availablePallets", value)
											}
										/>
									</FormField>
								</div>
							</li>
						)}
					</For>
				</ol>
				<Show when={form.vacancies.length === 0}>
					<p class="text-base">
						No free space listed, so Waypoint won't use this warehouse.
					</p>
				</Show>
				<Button
					type="button"
					variant="outline"
					class="h-11 self-start"
					disabled={pending()}
					onClick={() =>
						setForm((f) => {
							f.vacancies.push(emptyVacancyRow());
						})
					}
				>
					Add free space
				</Button>
			</FieldSet>

			<FormError message={error()} />
			<Button
				type="submit"
				class="h-12 w-full text-base sm:w-auto sm:self-start sm:px-8"
				disabled={pending()}
				aria-busy={pending() ? "true" : undefined}
			>
				<Show when={pending()}>
					<Spinner class="size-4" aria-hidden="true" role="presentation" />
				</Show>
				{pending() ? "Saving…" : editing() ? "Save changes" : "Add warehouse"}
			</Button>
		</form>
	);
}

const WINDOW_FIELDS = [
	{ name: "startsAt", label: "From" },
	{ name: "endsAt", label: "Until" },
] as const;
