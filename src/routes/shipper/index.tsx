import { Title } from "@solidjs/meta";
import { pageTitle } from "@/lib/constants";

export default function ShipperHome() {
	return (
		<main class="p-4">
			<Title>{pageTitle("Chat")}</Title>
			<h1 class="text-lg font-medium">Chat</h1>
			<p class="mt-1 text-muted-foreground">
				Your booking chat will appear here.
			</p>
		</main>
	);
}
