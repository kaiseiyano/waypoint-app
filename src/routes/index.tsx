import { Title } from "@solidjs/meta";
import { For } from "solid-js";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { APP_NAME, pageTitle } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { paths } from "../router";

const areas = [
	{
		title: "Dispatcher",
		text: "See today's return trips and approve match proposals.",
		href: paths.dispatch(),
	},
	{
		title: "Shipper",
		text: "Book a load by chat.",
		href: paths.shipper(),
	},
	{
		title: "Driver",
		text: "See your stops and pickup times.",
		href: paths.driver(),
	},
];

// This page becomes the sign-in page once real auth exists.
export default function Home() {
	return (
		<main class="mx-auto max-w-4xl px-4 py-12">
			<Title>{pageTitle("Home")}</Title>
			<header class="flex flex-wrap items-center gap-3">
				<h1 class="text-2xl font-semibold">{APP_NAME}</h1>
				<Badge variant="secondary">Simulated data</Badge>
			</header>
			<div class="mt-8 grid gap-4 sm:grid-cols-3">
				<For each={areas}>
					{(area) => (
						<Card>
							<CardHeader>
								<CardTitle>{area.title}</CardTitle>
								<CardDescription>{area.text}</CardDescription>
							</CardHeader>
							<CardContent class="flex-1" />
							<CardFooter>
								<a href={area.href} class={cn(buttonVariants(), "h-11 px-4")}>
									Open {area.title.toLowerCase()}
								</a>
							</CardFooter>
						</Card>
					)}
				</For>
			</div>
		</main>
	);
}
