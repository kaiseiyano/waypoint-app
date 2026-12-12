import { cn } from "@/lib/utils";

/** A labelled region for something that isn't built yet. */
export function Placeholder(props: {
	title: string;
	description: string;
	class?: string;
}) {
	return (
		<section
			class={cn(
				"flex flex-col gap-1 border border-dashed p-4 text-muted-foreground",
				props.class,
			)}
		>
			<h2 class="text-base font-medium text-foreground">{props.title}</h2>
			<p>{props.description}</p>
		</section>
	);
}
