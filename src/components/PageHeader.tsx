import { Show } from "solid-js";

/** The one h1 and intro line every page starts with. */
export function PageHeader(props: { title: string; description?: string }) {
	return (
		<header class="flex flex-col gap-1">
			<h1 class="text-2xl font-semibold tracking-tight">{props.title}</h1>
			<Show when={props.description}>
				<p class="text-base text-muted-foreground">{props.description}</p>
			</Show>
		</header>
	);
}
