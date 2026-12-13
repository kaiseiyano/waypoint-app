import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { planPriceWithPeriodText } from "@/lib/plan";
import { cn } from "@/lib/utils";
import { paths } from "@/router";

const linkClass = "h-11 px-6 text-sm";

/** The public home page: what Waypoint is, how it works, and the plan price. */
export function Landing() {
	return (
		<div class="flex flex-col gap-12">
			<section class="flex flex-col items-start gap-4">
				<h1 class="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
					Fill the empty return trip
				</h1>
				<p class="max-w-2xl text-base text-muted-foreground">
					Waypoint matches small loads with trucks that would otherwise drive
					back empty.
				</p>
				<div class="flex flex-wrap gap-2">
					<a href={paths.login()} class={cn(buttonVariants(), linkClass)}>
						Get started
					</a>
					<a
						href={paths.pricing()}
						class={cn(buttonVariants({ variant: "outline" }), linkClass)}
					>
						See pricing
					</a>
				</div>
			</section>

			<section class="flex flex-col gap-4">
				<h2 class="text-xl font-semibold">How it works</h2>
				<div class="grid gap-4 md:grid-cols-2">
					<Card>
						<CardHeader>
							<h3 class="text-sm font-medium">For shippers</h3>
						</CardHeader>
						<CardContent>
							<p class="text-base">
								Book a load with a simple form: pick up, drop off, time and
								pallets. Then follow its status.
							</p>
						</CardContent>
					</Card>
					<Card>
						<CardHeader>
							<h3 class="text-sm font-medium">For drivers</h3>
						</CardHeader>
						<CardContent>
							<p class="text-base">
								See your route on a map and your schedule. Drivers use Waypoint
								for free.
							</p>
						</CardContent>
					</Card>
				</div>
			</section>

			<section class="flex flex-col gap-2">
				<h2 class="text-xl font-semibold">Pricing</h2>
				<p class="text-base">
					The shipper plan is {planPriceWithPeriodText()}.{" "}
					<a href={paths.pricing()} class="underline underline-offset-4">
						See pricing
					</a>
				</p>
			</section>
		</div>
	);
}
