import { type JSX } from "@solidjs/web";
import { Show } from "solid-js";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
} from "@/components/ui/card";
import { APP_NAME } from "@/lib/constants";

/** The centred single-card page shared by sign-in, callback and welcome. */
export function AuthCard(props: {
	title: string;
	description?: string;
	children?: JSX.Element;
	footer?: JSX.Element;
}) {
	return (
		<main class="flex min-h-dvh flex-col items-center justify-center gap-4 bg-muted/40 p-4">
			<p class="text-sm font-semibold tracking-wide">{APP_NAME}</p>
			<Card class="w-full max-w-sm">
				<CardHeader>
					<h1 class="text-lg font-semibold tracking-tight text-balance">
						{props.title}
					</h1>
					<Show when={props.description}>
						<CardDescription class="text-sm">
							{props.description}
						</CardDescription>
					</Show>
				</CardHeader>
				<CardContent class="flex flex-col gap-4">{props.children}</CardContent>
				<Show when={props.footer}>
					<CardFooter class="text-sm text-muted-foreground">
						{props.footer}
					</CardFooter>
				</Show>
			</Card>
		</main>
	);
}
