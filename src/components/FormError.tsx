import { Show } from "solid-js";

/** A plain-language error line for forms; renders nothing without a message. */
export function FormError(props: { message?: string | null }) {
	return (
		<Show when={props.message}>
			<p
				role="alert"
				class="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
			>
				{props.message}
			</p>
		</Show>
	);
}
