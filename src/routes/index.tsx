import { Title } from "@solidjs/meta";
import { APP_NAME } from "@/lib/constants";

export default function Home() {
	return (
		<main class="px-4 py-12">
			<Title>{APP_NAME}</Title>
			<h1 class="text-4xl font-bold">{APP_NAME}</h1>
			<p class="mt-2 text-muted-foreground">The views are coming soon.</p>
		</main>
	);
}
