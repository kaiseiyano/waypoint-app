import type { JSX } from "@solidjs/web";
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
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Field,
	FieldDescription,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	NativeSelect,
	NativeSelectOption,
} from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api";
import {
	type BookingFormValues,
	emptyBookingForm,
	BOOKING_FIELD_ORDER,
	parseBookingForm,
} from "@/lib/booking";
import {
	BOOKING_MAX_DAYS_AHEAD,
	BOOKING_MAX_PALLETS,
	BOOKING_READY_GRACE_MINUTES,
} from "@/lib/constants";
import { useCreateBooking } from "@/lib/data";
import type { Booking, BookingInput, Place, ShipperId } from "@/lib/domain";
import { isoToJstLocal } from "@/lib/format";

const SAVE_FAILED = "Your booking wasn't saved. Please try again.";
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

type FieldName = keyof BookingFormValues;
const fieldId = (name: FieldName) => `booking-${name}`;
const descriptionId = (name: FieldName) => `${fieldId(name)}-description`;
const errorId = (name: FieldName) => `${fieldId(name)}-error`;

/** Label, control, description and error. Ids are stable: see `fieldId`. */
function FormField(props: {
	name: FieldName;
	label: string;
	description?: string;
	error: string | undefined;
	children: JSX.Element;
}) {
	return (
		<Field data-invalid={props.error ? "true" : undefined}>
			<FieldLabel for={fieldId(props.name)} class="text-base font-medium">
				{props.label}
			</FieldLabel>
			{props.children}
			<Show when={props.description}>
				<FieldDescription id={descriptionId(props.name)} class="text-sm">
					{props.description}
				</FieldDescription>
			</Show>
			<Show when={props.error}>
				{/* Not a live region: the summary announces on submit and the field's
				    description is read on focus. Icon and text, so it is not colour alone. */}
				<p
					id={errorId(props.name)}
					class="flex items-start gap-1.5 text-sm font-medium text-destructive"
				>
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
						class="mt-0.5 size-4 shrink-0"
					>
						<circle cx="12" cy="12" r="10" />
						<line x1="12" x2="12" y1="8" y2="12" />
						<line x1="12" x2="12.01" y1="16" y2="16" />
					</svg>
					<span>{props.error}</span>
				</p>
			</Show>
		</Field>
	);
}

function CheckField(props: {
	name: "chilled" | "priority";
	label: string;
	description?: string;
	checked: boolean;
	disabled: boolean;
	onChange: (checked: boolean) => void;
}) {
	return (
		<Field orientation="horizontal" class="items-start gap-3">
			<Checkbox
				id={fieldId(props.name)}
				data-field-border=""
				class="mt-2.5 size-6"
				checked={props.checked}
				onCheckedChange={(next) => props.onChange(next === true)}
				disabled={props.disabled}
				aria-describedby={
					props.description ? descriptionId(props.name) : undefined
				}
			/>
			<div class="flex flex-col gap-0.5">
				{/* min-h-11 and py: the label is the tap target, at least 44px tall. */}
				<FieldLabel
					for={fieldId(props.name)}
					class="min-h-11 cursor-pointer items-center py-2 text-base font-medium"
				>
					{props.label}
				</FieldLabel>
				<Show when={props.description}>
					<FieldDescription
						id={descriptionId(props.name)}
						class="-mt-1 text-sm"
					>
						{props.description}
					</FieldDescription>
				</Show>
			</div>
		</Field>
	);
}

export function BookingForm(props: {
	shipperId: ShipperId;
	places: Place[];
	onBooked: (booking: Booking) => void;
}) {
	const create = useCreateBooking();
	const [form, setForm] = createStore<BookingFormValues>(emptyBookingForm());
	const [touched, setTouched] = createStore<
		Partial<Record<FieldName, boolean>>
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
		const result = parseBookingForm(form, new Date());
		return result.ok ? {} : result.errors;
	});
	/** A field's error, once the field was touched or a submit was tried. */
	const shown = (name: FieldName): string | undefined =>
		attempted() || touched[name] ? errors()[name] : undefined;

	// The summary's problems, in form order, as of the last submit. It changes only on submit
	// (as GOV.UK's does): it's a live region, so updating it while someone types would make
	// a screen reader interrupt them. The inline errors still update as fields are fixed.
	const [summaryItems, setSummaryItems] = createSignal<ErrorSummaryItem[]>([]);

	const text =
		(name: FieldName) => (e: { currentTarget: { value: string } }) => {
			const value = e.currentTarget.value;
			setForm((f) => {
				(f as Record<FieldName, string | boolean>)[name] = value;
			});
		};
	const touch = (name: FieldName) => () =>
		setTouched((t) => {
			t[name] = true;
		});
	const setCheck = (name: "chilled" | "priority", value: boolean) =>
		setForm((f) => {
			f[name] = value;
		});

	// "Booking…" is an optimistic flag, so it clears by itself when the action settles.
	const book = action(function* (input: BookingInput) {
		setPending(true);
		setError(null);
		try {
			const booking = (yield create(props.shipperId, input)) as Booking;
			props.onBooked(booking);
		} catch (err) {
			setError(isApiError(err) ? err.message : SAVE_FAILED);
		}
	});

	const submit = (e: SubmitEvent) => {
		e.preventDefault();
		if (pending()) return;
		setAttempted(true);
		const result = parseBookingForm(form, new Date());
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
		"aria-describedby":
			[
				hasDescription ? descriptionId(name) : null,
				shown(name) ? errorId(name) : null,
			]
				.filter(Boolean)
				.join(" ") || undefined,
		"aria-invalid": shown(name) ? ("true" as const) : undefined,
		disabled: pending(),
		"data-field-border": "",
	});

	return (
		<form
			onSubmit={submit}
			class="flex max-w-2xl flex-col gap-8"
			novalidate
			aria-busy={pending() ? "true" : undefined}
		>
			<p class="text-base text-muted-foreground">
				Please answer every question. Tick the boxes under “Special handling”
				only if they apply.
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
						name="cargo"
						label="What are you sending?"
						description="For example: Peaches, 40 boxes."
						error={shown("cargo")}
					>
						<Input
							{...inputProps("cargo", true)}
							data-field-text=""
							value={form.cargo}
							onInput={text("cargo")}
							onBlur={touch("cargo")}
						/>
					</FormField>
					<FormField
						name="pallets"
						label="Pallets"
						description={`Up to ${BOOKING_MAX_PALLETS}. Halves are fine, like 2.5.`}
						error={shown("pallets")}
					>
						<Input
							{...inputProps("pallets", true)}
							data-field-text=""
							// Text, not type="number": a number input reports "" for a half-typed "2.", and
							// rewriting that would wipe it. inputmode still brings up the number keypad.
							type="text"
							inputmode="decimal"
							autocomplete="off"
							value={form.pallets}
							onInput={text("pallets")}
							onBlur={touch("pallets")}
						/>
					</FormField>
				</div>
			</FieldSet>

			<FieldSet>
				<FieldLegend class="data-[variant=legend]:text-lg font-semibold">
					Where
				</FieldLegend>
				<div class="grid gap-4 sm:grid-cols-2">
					<For each={PLACE_FIELDS}>
						{(f) => (
							<FormField name={f.name} label={f.label} error={shown(f.name)}>
								<NativeSelect
									{...inputProps(f.name, false)}
									data-field-text=""
									value={form[f.name]}
									onChange={(e) => {
										text(f.name)(e);
										touch(f.name)();
									}}
								>
									<NativeSelectOption value="">
										Choose a place
									</NativeSelectOption>
									<For each={props.places}>
										{(p) => (
											<NativeSelectOption value={p.id}>
												{p.name}
											</NativeSelectOption>
										)}
									</For>
								</NativeSelect>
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
								name={f.name}
								label={f.label}
								description="Japan time."
								error={shown(f.name)}
							>
								<Input
									{...inputProps(f.name, true)}
									data-field-text=""
									type="datetime-local"
									min={minTime}
									max={maxTime}
									// No value binding: a half-filled date reads as "", and rewriting
									// that (when its error appears) would clear what was typed.
									onInput={text(f.name)}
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
				<CheckField
					name="chilled"
					label="Needs a chilled truck"
					checked={form.chilled}
					disabled={pending()}
					onChange={(v) => setCheck("chilled", v)}
				/>
				<CheckField
					name="priority"
					label="Medical priority"
					description="Medical supplies go first."
					checked={form.priority}
					disabled={pending()}
					onChange={(v) => setCheck("priority", v)}
				/>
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
					You'll see the price as soon as it's booked.
				</p>
			</div>
		</form>
	);
}

const PLACE_FIELDS = [
	{ name: "pickupId", label: "Pick up from" },
	{ name: "dropoffId", label: "Deliver to" },
] as const;

const TIME_FIELDS = [
	{ name: "readyAt", label: "Ready from" },
	{ name: "deliverBy", label: "Deliver by" },
] as const;
