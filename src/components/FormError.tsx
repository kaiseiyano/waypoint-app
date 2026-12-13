import { Show } from "solid-js";

/** A plain-language error line for forms; renders nothing without a message. */
export function FormError(props: { message?: string | null }) {
	return (
		<Show when={props.message}>
			{/* Plain background: destructive text on a destructive tint is only ~4.3:1. */}
			<p
				role="alert"
				class="border-2 border-destructive bg-background px-3 py-2 text-base font-medium text-destructive"
			>
				{props.message}
			</p>
		</Show>
	);
}
