import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";

export const descriptionId = (id: string) => `${id}-description`;
export const errorId = (id: string) => `${id}-error`;

/** The aria-describedby value for a control: its description, then its error. */
export function describedBy(
	id: string,
	hasDescription: boolean,
	error: string | undefined,
): string | undefined {
	return (
		[hasDescription ? descriptionId(id) : null, error ? errorId(id) : null]
			.filter(Boolean)
			.join(" ") || undefined
	);
}

/** An error line under a control: icon and text, so it is not colour alone. */
export function FieldErrorText(props: {
	id: string;
	error: string | undefined;
}) {
	return (
		<Show when={props.error}>
			{/* Not a live region: a form's summary announces on submit and the field's
			    description is read on focus. */}
			<p
				id={errorId(props.id)}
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
	);
}

/**
 * Label, control, description and error. The control takes `id={props.id}` and
 * `aria-describedby={describedBy(...)}` from the caller; ids derive from `id`.
 */
export function FormField(props: {
	id: string;
	label: string;
	description?: string;
	error: string | undefined;
	children: JSX.Element;
}) {
	return (
		<Field data-invalid={props.error ? "true" : undefined}>
			<FieldLabel for={props.id} class="text-base font-medium">
				{props.label}
			</FieldLabel>
			{props.children}
			<Show when={props.description}>
				<FieldDescription id={descriptionId(props.id)} class="text-sm">
					{props.description}
				</FieldDescription>
			</Show>
			<FieldErrorText id={props.id} error={props.error} />
		</Field>
	);
}
