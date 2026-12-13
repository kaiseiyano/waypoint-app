import { For } from "solid-js";

export interface ErrorSummaryItem {
	/** The id of the field this error belongs to. */
	fieldId: string;
	message: string;
}

/**
 * The list of problems shown at the top of a form after a failed submit. The
 * form focuses it (`ref`), so a screen reader reads it once, and each message
 * links to its field. This is the only live region in the form: per-field
 * errors are not announced, they are read as the field's description.
 */
export function ErrorSummary(props: {
	items: ErrorSummaryItem[];
	/** Default "Please fix these before booking". */
	title?: string;
	ref?: (el: HTMLDivElement) => void;
}) {
	const focusField = (id: string) => (e: MouseEvent) => {
		e.preventDefault();
		document.getElementById(id)?.focus();
	};
	return (
		<div
			ref={props.ref}
			tabindex="-1"
			role="alert"
			aria-labelledby="error-summary-title"
			class="flex flex-col gap-2 border-2 border-destructive bg-background p-4"
		>
			<h2
				id="error-summary-title"
				class="flex items-center gap-2 text-lg font-semibold text-destructive"
			>
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
					class="size-5 shrink-0"
				>
					<circle cx="12" cy="12" r="10" />
					<line x1="12" x2="12" y1="8" y2="12" />
					<line x1="12" x2="12.01" y1="16" y2="16" />
				</svg>
				{props.title ?? "Please fix these before booking"}
			</h2>
			<ul class="flex flex-col gap-1 text-base">
				<For each={props.items}>
					{(item) => (
						<li>
							<a
								href={`#${item.fieldId}`}
								onClick={focusField(item.fieldId)}
								class="inline-flex min-h-11 items-center font-medium text-destructive underline underline-offset-4"
							>
								{item.message}
							</a>
						</li>
					)}
				</For>
			</ul>
		</div>
	);
}
