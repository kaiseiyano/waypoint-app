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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Field,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	NativeSelect,
	NativeSelectOptGroup,
	NativeSelectOption,
} from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api";
import {
	BOOKING_FIELD_ORDER,
	emptyBookingForm,
	fieldFromPointer,
	parseBookingForm,
	placeChoice,
	warehouseChoice,
	type BookingErrorField,
	type BookingFormValues,
} from "@/lib/booking";
import {
	BOOKING_MAX_DAYS_AHEAD,
	BOOKING_MAX_PALLETS,
	BOOKING_READY_GRACE_MINUTES,
} from "@/lib/constants";
import { useCreateBooking } from "@/lib/data";
import type { BookingInput, BookingSummary, Warehouse } from "@/lib/domain";
import { isoToJstLocal } from "@/lib/format";
import { KNOWN_PLACES } from "@/lib/places";
import { apiErrorMessage } from "@/lib/view";
import { paths } from "@/router";

const SAVE_FAILED = "Your booking wasn't saved. Please try again.";
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

type FieldName = keyof BookingFormValues;
const fieldId = (name: FieldName) => `booking-${name}`;

/** One select for a booking end: the shipper's warehouses first, then the known places. */
function LocationSelect(props: {
	name: "pickup" | "dropoff";
	value: string;
	warehouses: Warehouse[];
	error: string | undefined;
	disabled: boolean;
	onChange: (value: string) => void;
}) {
	return (
		<NativeSelect
			id={fieldId(props.name)}
			data-field-border=""
			data-field-text=""
			value={props.value}
			disabled={props.disabled}
			aria-invalid={props.error ? "true" : undefined}
			aria-describedby={describedBy(fieldId(props.name), false, props.error)}
			onChange={(e) => props.onChange(e.currentTarget.value)}
		>
			<NativeSelectOption value="">Choose a place</NativeSelectOption>
			<Show when={props.warehouses.length > 0}>
				<NativeSelectOptGroup label="Your warehouses">
					<For each={props.warehouses}>
						{(w) => (
							<NativeSelectOption value={warehouseChoice(w.warehouseId)}>
								{w.place.name} ({w.warehouseId})
							</NativeSelectOption>
						)}
					</For>
				</NativeSelectOptGroup>
			</Show>
			<NativeSelectOptGroup label="Other places">
				<For each={KNOWN_PLACES}>
					{(p) => (
						<NativeSelectOption value={placeChoice(p.key)}>
							{p.name}
						</NativeSelectOption>
					)}
				</For>
			</NativeSelectOptGroup>
		</NativeSelect>
	);
}

export function BookingForm(props: {
	warehouses: Warehouse[];
	onBooked: (booking: BookingSummary) => void;
}) {
	const create = useCreateBooking();
	const [form, setForm] = createStore<BookingFormValues>(emptyBookingForm());
	const [touched, setTouched] = createStore<
		Partial<Record<FieldName, boolean>>
	>({});
	// A 422's message, on the field its `field` pointer names, until that field changes.
	const [serverErrors, setServerErrors] = createStore<
		Partial<Record<BookingErrorField, string>>
	>({});
	const [attempted, setAttempted] = createSignal(false);
	// Optimistic: a plain signal written before the action would stay held until it settles.
	const [pending, setPending] = createOptimistic(false);
	const [error, setError] = createSignal<string | null>(null);
	let summary: HTMLDivElement | undefined;

	// A hint for the date pickers only; parseBookingForm is the real check.
	const created = Date.now();
	const minTime = isoToJstLocal(
		new Date(created - BOOKING_READY_GRACE_MINUTES * MINUTE_MS).toISOString(),
	);
	const maxTime = isoToJstLocal(
		new Date(created + BOOKING_MAX_DAYS_AHEAD * DAY_MS).toISOString(),
	);

	const errors = createMemo(() => {
		const result = parseBookingForm(form, new Date(), props.warehouses);
		return result.ok ? {} : result.errors;
	});
	/** A field's error, once the field was touched or a submit was tried; else the server's. */
	const shown = (name: FieldName): string | undefined =>
		(attempted() || touched[name] ? errors()[name] : undefined) ??
		serverErrors[name as BookingErrorField];

	// The summary's problems, in form order, as of the last submit. It changes only on submit
	// (as GOV.UK's does): it's a live region, so updating it while someone types would make
	// a screen reader interrupt them. The inline errors still update as fields are fixed.
	const [summaryItems, setSummaryItems] = createSignal<ErrorSummaryItem[]>([]);

	const write = (name: FieldName, value: string | boolean) => {
		setForm((f) => {
			(f as Record<FieldName, string | boolean>)[name] = value;
		});
		setServerErrors((s) => {
			delete s[name as BookingErrorField];
		});
	};
	// For `onValueChange` on a controlled <Input>: it fires before the Input puts its `value`
	// back, so the store has the new text by then. Read in `onInput`, the field is already reset.
	const text = (name: FieldName) => (value: string) => write(name, value);
	const touch = (name: FieldName) => () =>
		setTouched((t) => {
			t[name] = true;
		});

	// "Booking…" is an optimistic flag, so it clears by itself when the action settles.
	const book = action(function* (input: BookingInput) {
		setPending(true);
		setError(null);
		try {
			const booking = (yield create(input)) as BookingSummary;
			props.onBooked(booking);
		} catch (err) {
			const field =
				isApiError(err) && err.status === 422
					? fieldFromPointer(err.field)
					: null;
			if (field && isApiError(err))
				setServerErrors((s) => {
					s[field] = err.message;
				});
			setError(apiErrorMessage(err, SAVE_FAILED));
		}
	});

	const submit = (e: SubmitEvent) => {
		e.preventDefault();
		if (pending()) return;
		setAttempted(true);
		const result = parseBookingForm(form, new Date(), props.warehouses);
		if (!result.ok) {
			setSummaryItems(
				BOOKING_FIELD_ORDER.flatMap((name) => {
					const message = result.errors[name];
					return message ? [{ fieldId: fieldId(name), message }] : [];
				}),
			);
			// The summary links to each field; focus it so it is read once.
			flush();
			summary?.focus();
			return;
		}
		setSummaryItems([]);
		void book(result.input);
	};

	const inputProps = (name: FieldName, hasDescription: boolean) => ({
		id: fieldId(name),
		"aria-describedby": describedBy(fieldId(name), hasDescription, shown(name)),
		"aria-invalid": shown(name) ? ("true" as const) : undefined,
		disabled: pending(),
		"data-field-border": "",
		"data-field-text": "",
	});

	return (
		<form
			onSubmit={submit}
			class="flex max-w-2xl flex-col gap-8"
			novalidate
			aria-busy={pending() ? "true" : undefined}
		>
			<p class="text-base text-muted-foreground">
				Please answer every question. Tick “Needs a chilled truck” only if it
				applies.
			</p>

			<Show when={summaryItems().length > 0}>
				<ErrorSummary items={summaryItems()} ref={(el) => (summary = el)} />
			</Show>

			<FieldSet>
				<FieldLegend class="data-[variant=legend]:text-lg font-semibold">
					What
				</FieldLegend>
				<div class="grid gap-4 sm:grid-cols-[2fr_1fr]">
					<FormField
						id={fieldId("cargo")}
						label="What are you sending?"
						description="For example: Peaches, 40 boxes."
						error={shown("cargo")}
					>
						<Input
							{...inputProps("cargo", true)}
							value={form.cargo}
							onValueChange={text("cargo")}
							onBlur={touch("cargo")}
						/>
					</FormField>
					<FormField
						id={fieldId("pallets")}
						label="Pallets"
						description={`Up to ${BOOKING_MAX_PALLETS}. Halves are fine, like 2.5.`}
						error={shown("pallets")}
					>
						<Input
							{...inputProps("pallets", true)}
							// Text, not type="number": a number input reports "" for a half-typed "2.", and
							// rewriting that would wipe it. inputmode still brings up the number keypad.
							type="text"
							inputmode="decimal"
							autocomplete="off"
							value={form.pallets}
							onValueChange={text("pallets")}
							onBlur={touch("pallets")}
						/>
					</FormField>
				</div>
			</FieldSet>

			<FieldSet>
				<FieldLegend class="data-[variant=legend]:text-lg font-semibold">
					Size
				</FieldLegend>
				<p id="booking-size-description" class="text-sm text-muted-foreground">
					Outside measurements of the packed load, in centimetres. A standard
					pallet is 110 × 110 cm.
				</p>
				<div class="grid gap-4 sm:grid-cols-3">
					<For each={DIMENSION_FIELDS}>
						{(f) => (
							<FormField
								id={fieldId(f.name)}
								label={f.label}
								error={shown(f.name)}
							>
								<Input
									{...inputProps(f.name, false)}
									type="text"
									inputmode="decimal"
									autocomplete="off"
									value={form[f.name]}
									onValueChange={text(f.name)}
									onBlur={touch(f.name)}
								/>
							</FormField>
						)}
					</For>
				</div>
			</FieldSet>

			<FieldSet>
				<FieldLegend class="data-[variant=legend]:text-lg font-semibold">
					Where
				</FieldLegend>
				<Show when={props.warehouses.length === 0}>
					<p class="text-base text-muted-foreground">
						You have no warehouses yet.{" "}
						<a
							href={paths.shipper.warehouses.new()}
							class="font-medium text-foreground underline underline-offset-4"
						>
							Add a warehouse
						</a>{" "}
						to pick up from it, or choose a place from the list.
					</p>
				</Show>
				<div class="grid gap-4 sm:grid-cols-2">
					<For each={PLACE_FIELDS}>
						{(f) => (
							<FormField
								id={fieldId(f.name)}
								label={f.label}
								error={shown(f.name)}
							>
								<LocationSelect
									name={f.name}
									value={form[f.name]}
									warehouses={props.warehouses}
									error={shown(f.name)}
									disabled={pending()}
									onChange={(value) => {
										write(f.name, value);
										touch(f.name)();
									}}
								/>
							</FormField>
						)}
					</For>
				</div>
			</FieldSet>

			<FieldSet>
				<FieldLegend class="data-[variant=legend]:text-lg font-semibold">
					When
				</FieldLegend>
				<div class="grid gap-4 sm:grid-cols-2">
					<For each={TIME_FIELDS}>
						{(f) => (
							<FormField
								id={fieldId(f.name)}
								label={f.label}
								description="Japan time."
								error={shown(f.name)}
							>
								<Input
									{...inputProps(f.name, true)}
									type="datetime-local"
									min={minTime}
									max={maxTime}
									// No value binding: a half-filled date reads as "", and rewriting
									// that (when its error appears) would clear what was typed.
									onInput={(e) => write(f.name, e.currentTarget.value)}
									onChange={touch(f.name)}
									onBlur={touch(f.name)}
								/>
							</FormField>
						)}
					</For>
				</div>
			</FieldSet>

			<FieldSet>
				<FieldLegend class="data-[variant=legend]:text-lg font-semibold">
					Special handling (only if needed)
				</FieldLegend>
				<Field orientation="horizontal" class="items-start gap-3">
					<Checkbox
						id={fieldId("chilled")}
						data-field-border=""
						class="mt-2.5 size-6"
						checked={form.chilled}
						onCheckedChange={(next) => write("chilled", next === true)}
						disabled={pending()}
					/>
					{/* min-h-11 and py: the label is the tap target, at least 44px tall. */}
					<FieldLabel
						for={fieldId("chilled")}
						class="min-h-11 cursor-pointer items-center py-2 text-base font-medium"
					>
						Needs a chilled truck
					</FieldLabel>
				</Field>
			</FieldSet>

			<FormError message={error()} />
			<div class="flex flex-col gap-2">
				<Button
					type="submit"
					class="h-12 w-full text-base sm:w-auto sm:self-start sm:px-8"
					disabled={pending()}
					aria-busy={pending() ? "true" : undefined}
				>
					<Show when={pending()}>
						<Spinner class="size-4" aria-hidden="true" role="presentation" />
					</Show>
					{pending() ? "Booking…" : "Book this load"}
				</Button>
				<p class="text-base text-muted-foreground">
					We plan it straight away. You'll see the pick-up and delivery times
					once a truck is assigned.
				</p>
			</div>
		</form>
	);
}

const DIMENSION_FIELDS = [
	{ name: "length", label: "Length (cm)" },
	{ name: "width", label: "Width (cm)" },
	{ name: "height", label: "Height (cm)" },
] as const;

const PLACE_FIELDS = [
	{ name: "pickup", label: "Pick up from" },
	{ name: "dropoff", label: "Deliver to" },
] as const;

const TIME_FIELDS = [
	{ name: "readyAt", label: "Ready from" },
	{ name: "deliverBy", label: "Deliver by" },
] as const;
