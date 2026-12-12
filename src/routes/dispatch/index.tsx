import { Title } from "@solidjs/meta";
import { pageTitle } from "@/lib/constants";

export default function DispatchHome() {
	return (
		<main class="p-4">
			<Title>{pageTitle("Dispatch")}</Title>
			<h1 class="text-lg font-medium">Dispatch</h1>
			<p class="mt-1 text-muted-foreground">
				Trips, the map and match proposals will appear here.
			</p>
		</main>
	);
}
