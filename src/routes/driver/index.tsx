import { Title } from "@solidjs/meta";
import { pageTitle } from "@/lib/constants";

export default function DriverHome() {
	return (
		<main class="p-4">
			<Title>{pageTitle("Today's trip")}</Title>
			<h1 class="text-lg font-medium">Today's trip</h1>
			<p class="mt-1 text-muted-foreground">Your stops will appear here.</p>
		</main>
	);
}
