import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * A labelled region for something that isn't built yet. Hatched, with a thick
 * dashed border and a "Planned" tag, so it can't be mistaken for real content
 * or for an EmptyState.
 */
export function Placeholder(props: {
	title: string;
	description: string;
	class?: string;
}) {
	return (
		<section
			class={cn(
				"flex flex-col items-start gap-2 border-2 border-dashed border-foreground/40 bg-[repeating-linear-gradient(135deg,transparent_0_10px,var(--border)_10px_20px)] p-4",
				props.class,
			)}
		>
			<Badge variant="outline" class="h-6 border-dashed bg-background text-sm">
				Planned: not built yet
			</Badge>
			<h2 class="bg-background/90 text-base font-semibold">{props.title}</h2>
			<p class="bg-background/90 text-sm">{props.description}</p>
		</section>
	);
}
