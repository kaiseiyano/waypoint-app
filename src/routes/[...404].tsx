import { Title } from "@solidjs/meta";
import type { RouteDefinition } from "@solidjs/router";
import { httpStatus } from "@solidjs/web";
import { APP_NAME } from "@/lib/constants";
import { paths } from "../router";

// The catch-all route. httpStatus() is a no-op in the browser and takes
// effect when SSR is enabled; it runs in preload so the status code is set
// before the response head flushes.
export const route = {
	preload: () => httpStatus(404),
} satisfies RouteDefinition;

export default function NotFound() {
	return (
		<main class="px-4 py-12">
			<Title>{`Not Found - ${APP_NAME}`}</Title>
			<h1 class="text-4xl font-bold">Page Not Found</h1>
			<p class="mt-2 text-muted-foreground">
				That page does not exist.{" "}
				<a
					class="font-semibold text-primary underline underline-offset-4"
					href={paths()}
				>
					Back to home
				</a>
			</p>
		</main>
	);
}
