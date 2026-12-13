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
import {
	Field,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import {
	emptyDriverForm,
	emptyShiftRow,
	parseDriverForm,
	toDriverFormValues,
	type DriverFormErrors,
	type DriverFormValues,
	type ShiftRow,
} from "@/lib/driver";
import type { Driver, TruckType } from "@/lib/domain";
import { apiErrorMessage } from "@/lib/view";

const SAVE_FAILED = "Your truck and shifts weren't saved. Please try again.";

const TRUCK_TYPES: { value: TruckType; title: string; text: string }[] = [
	{ value: "dry", title: "Dry", text: "A standard box or curtain-side truck." },
	{ value: "chilled", title: "Chilled", text: "A refrigerated truck." },
];

const id = {
	truckType: "driver-truckType",
	capacity: "driver-capacityPallets",
	shift: (i: number, field: keyof ShiftRow) => `driver-shift-${i}-${field}`,
};

/** The problems in form order, for the summary. */
function summaryItems(errors: DriverFormErrors): ErrorSummaryItem[] {
	const items: ErrorSummaryItem[] = [];
	if (errors.truckType)
		items.push({ fieldId: id.truckType, message: errors.truckType });
	if (errors.capacityPallets)
		items.push({ fieldId: id.capacity, message: errors.capacityPallets });
	errors.shifts?.forEach((row, i) => {
		for (const field of ["startsAt", "endsAt", "startPlace"] as const) {
			const message = row?.[field];
			if (message)
				items.push({
					fieldId: id.shift(i, field),
					message: `Shift ${i + 1}: ${message}`,
				});
		}
	});
	return items;
}

/**
 * The driver's truck and shifts, prefilled from `initial` (ended shifts left out). Saving
 * replaces everything the backend holds: every active and future shift must be listed.
 */
export function DriverForm(props: {
	initial: Driver | null;
	onSave: (driver: Driver) => Promise<unknown>;
	onSaved: () => void;
}) {
	// Follows `initial` (it changes only after a save), and is edited in between.
	const [form, setForm] = createStore<DriverFormValues>((draft) => {
		const v = props.initial
			? toDriverFormValues(props.initial, new Date())
			: emptyDriverForm();
		draft.truckType = v.truckType;
		draft.capacityPallets = v.capacityPallets;
		draft.shifts = v.shifts;
	}, emptyDriverForm());
	const [attempted, setAttempted] = createSignal(false);
	const [pending, setPending] = createOptimistic(false);
	const [error, setError] = createSignal<string | null>(null);
	const [summary, setSummary] = createSignal<ErrorSummaryItem[]>([]);
	let summaryEl: HTMLDivElement | undefined;

	const errors = createMemo((): DriverFormErrors => {
		const result = parseDriverForm(form);
		return result.ok ? {} : result.errors;
	});
	const shown = <T,>(value: T | undefined): T | undefined =>
		attempted() ? value : undefined;
	const rowError = (i: number, field: "startsAt" | "endsAt" | "startPlace") =>
		shown(errors().shifts?.[i]?.[field]);

	const save = action(function* (driver: Driver) {
		setPending(true);
		setError(null);
		try {
			yield props.onSave(driver);
			props.onSaved();
		} catch (err) {
			setError(apiErrorMessage(err, SAVE_FAILED));
		}
	});

	const submit = (e: SubmitEvent) => {
		e.preventDefault();
		if (pending()) return;
		setAttempted(true);
		const result = parseDriverForm(form);
		if (!result.ok) {
			setSummary(summaryItems(result.errors));
			flush();
			summaryEl?.focus();
			return;
		}
		setSummary([]);
		void save(result.driver);
	};

	const setRow = (
		i: number,
		field: "startsAt" | "endsAt" | "startPlace",
		value: string,
	) =>
		setForm((f) => {
			f.shifts[i][field] = value;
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
					Truck
				</FieldLegend>
				<Field data-invalid={shown(errors().truckType) ? "true" : undefined}>
					<span class="text-base font-medium">Truck type</span>
					<RadioGroup
						aria-label="Truck type"
						value={form.truckType}
						onValueChange={(v) =>
							setForm((f) => {
								f.truckType = v as TruckType;
							})
						}
						disabled={pending()}
					>
						<For each={TRUCK_TYPES}>
							{(t, i) => (
								<FieldLabel class="min-h-14 cursor-pointer border p-3 has-data-checked:border-primary has-data-checked:bg-primary/5">
									<Field orientation="horizontal" class="items-center">
										<div class="flex flex-1 flex-col gap-0.5">
											<span class="text-base font-semibold">{t.title}</span>
											<span class="text-sm text-muted-foreground">
												{t.text}
											</span>
										</div>
										<RadioGroupItem
											value={t.value}
											id={i() === 0 ? id.truckType : undefined}
										/>
									</Field>
								</FieldLabel>
							)}
						</For>
					</RadioGroup>
					<Show when={shown(errors().truckType)}>
						<p class="text-sm font-medium text-destructive">
							{errors().truckType}
						</p>
					</Show>
				</Field>
				<FormField
					id={id.capacity}
					label="Capacity in pallets"
					description="How many pallets your truck carries."
					error={shown(errors().capacityPallets)}
				>
					<Input
						id={id.capacity}
						data-field-border=""
						data-field-text=""
						class="sm:max-w-40"
						type="text"
						inputmode="decimal"
						autocomplete="off"
						value={form.capacityPallets}
						disabled={pending()}
						aria-invalid={shown(errors().capacityPallets) ? "true" : undefined}
						aria-describedby={describedBy(
							id.capacity,
							true,
							shown(errors().capacityPallets),
						)}
						// onValueChange, not onInput: a controlled <Input> puts `value` back before onInput runs.
						onValueChange={(value) => {
							setForm((f) => {
								f.capacityPallets = value;
							});
						}}
					/>
				</FormField>
			</FieldSet>

			<FieldSet>
				<FieldLegend class="data-[variant=legend]:text-lg font-semibold">
					Shifts
				</FieldLegend>
				<p class="text-base text-muted-foreground">
					Japan time. List every shift you're working from now on: shifts you
					remove here are cleared.
				</p>
				<ol class="flex flex-col gap-4">
					<For each={form.shifts}>
						{(row, i) => (
							<li class="flex flex-col gap-3 border p-3">
								<div class="flex items-center justify-between gap-2">
									<span class="font-medium">Shift {i() + 1}</span>
									<Button
										type="button"
										variant="ghost"
										class="h-11"
										disabled={pending()}
										onClick={() =>
											setForm((f) => {
												f.shifts.splice(i(), 1);
											})
										}
									>
										Remove <span class="sr-only">shift {i() + 1}</span>
									</Button>
								</div>
								<div class="grid gap-3 sm:grid-cols-2">
									<FormField
										id={id.shift(i(), "startsAt")}
										label="Starts"
										error={rowError(i(), "startsAt")}
									>
										<Input
											id={id.shift(i(), "startsAt")}
											data-field-border=""
											data-field-text=""
											type="datetime-local"
											// Uncontrolled: a half-typed date reads as "", and writing that back would clear it.
											defaultValue={row.startsAt}
											disabled={pending()}
											aria-invalid={
												rowError(i(), "startsAt") ? "true" : undefined
											}
											aria-describedby={describedBy(
												id.shift(i(), "startsAt"),
												false,
												rowError(i(), "startsAt"),
											)}
											onInput={(e) =>
												setRow(i(), "startsAt", e.currentTarget.value)
											}
										/>
									</FormField>
									<FormField
										id={id.shift(i(), "endsAt")}
										label="Ends"
										error={rowError(i(), "endsAt")}
									>
										<Input
											id={id.shift(i(), "endsAt")}
											data-field-border=""
											data-field-text=""
											type="datetime-local"
											defaultValue={row.endsAt}
											disabled={pending()}
											aria-invalid={
												rowError(i(), "endsAt") ? "true" : undefined
											}
											aria-describedby={describedBy(
												id.shift(i(), "endsAt"),
												false,
												rowError(i(), "endsAt"),
											)}
											onInput={(e) =>
												setRow(i(), "endsAt", e.currentTarget.value)
											}
										/>
									</FormField>
								</div>
								<FormField
									id={id.shift(i(), "startPlace")}
									label="Starts from"
									error={rowError(i(), "startPlace")}
								>
									<PlaceSelect
										id={id.shift(i(), "startPlace")}
										value={row.startPlace}
										storedPlace={row.storedPlace}
										disabled={pending()}
										invalid={!!rowError(i(), "startPlace")}
										describedBy={describedBy(
											id.shift(i(), "startPlace"),
											false,
											rowError(i(), "startPlace"),
										)}
										onChange={(v) => setRow(i(), "startPlace", v)}
									/>
								</FormField>
							</li>
						)}
					</For>
				</ol>
				<Show when={form.shifts.length === 0}>
					<p class="text-base">
						No shifts. Saving like this clears your availability.
					</p>
				</Show>
				<Button
					type="button"
					variant="outline"
					class="h-11 self-start"
					disabled={pending()}
					onClick={() =>
						setForm((f) => {
							f.shifts.push(emptyShiftRow());
						})
					}
				>
					Add a shift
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
				{pending() ? "Saving…" : "Save truck and shifts"}
			</Button>
		</form>
	);
}
