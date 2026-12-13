import type { JSX } from "@solidjs/web";
import {
	action,
	createMemo,
	createOptimistic,
	createSignal,
	createStore,
	For,
	Show,
} from "solid-js";
import { FormError } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Field,
	FieldDescription,
	FieldError,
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
	firstInvalidField,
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
			<FieldLabel for={fieldId(props.name)}>{props.label}</FieldLabel>
			{props.children}
			<Show when={props.description}>
				<FieldDescription id={descriptionId(props.name)}>
					{props.description}
				</FieldDescription>
			</Show>
			<FieldError id={errorId(props.name)}>{props.error}</FieldError>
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
		<Field orientation="horizontal">
			<Checkbox
				id={fieldId(props.name)}
				class="size-6"
				checked={props.checked}
				onCheckedChange={(next) => props.onChange(next === true)}
				disabled={props.disabled}
				aria-describedby={
					props.description ? descriptionId(props.name) : undefined
				}
			/>
			<div class="flex flex-col gap-0.5">
				<FieldLabel for={fieldId(props.name)} class="text-sm">
					{props.label}
				</FieldLabel>
				<Show when={props.description}>
					<FieldDescription id={descriptionId(props.name)}>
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
			const first = firstInvalidField(result.errors);
			if (first) document.getElementById(fieldId(first))?.focus();
			return;
		}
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
	});

	return (
		<form
			onSubmit={submit}
			class="flex max-w-2xl flex-col gap-6"
			novalidate
			aria-busy={pending() ? "true" : undefined}
		>
			<FieldSet>
				<FieldLegend>What</FieldLegend>
				<div class="grid gap-4 sm:grid-cols-[2fr_1fr]">
					<FormField
						name="cargo"
						label="What are you sending?"
						description="For example: Peaches, 40 boxes."
						error={shown("cargo")}
					>
						<Input
							{...inputProps("cargo", true)}
							class="h-11 text-sm"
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
							class="h-11 text-sm"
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
				<FieldLegend>Where</FieldLegend>
				<div class="grid gap-4 sm:grid-cols-2">
					<For each={PLACE_FIELDS}>
						{(f) => (
							<FormField name={f.name} label={f.label} error={shown(f.name)}>
								<NativeSelect
									{...inputProps(f.name, false)}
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
				<FieldLegend>When</FieldLegend>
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
									class="h-11 text-sm"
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
				<FieldLegend>Needs</FieldLegend>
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
					class="h-11 self-start text-sm"
					disabled={pending()}
					aria-busy={pending() ? "true" : undefined}
				>
					<Show when={pending()}>
						<Spinner class="size-4" aria-hidden="true" role="presentation" />
					</Show>
					{pending() ? "Booking…" : "Book this load"}
				</Button>
				<p class="text-sm text-muted-foreground">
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
