import { Title } from "@solidjs/meta";
import { pageTitle } from "@/lib/constants";

export function NotDesignedYet(props: { title: string }) {
	return (
		<main class="p-4">
			<Title>{pageTitle(props.title)}</Title>
			<h1 class="text-lg font-medium">{props.title}</h1>
			<p class="mt-1 text-muted-foreground">This page isn't designed yet.</p>
		</main>
	);
}
