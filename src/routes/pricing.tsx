import { Title } from "@solidjs/meta";
import { PageHeader } from "@/components/PageHeader";
import { SiteLayout } from "@/components/SiteLayout";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { pageTitle } from "@/lib/constants";
import { PLAN_PERIOD_TEXT, planPriceText } from "@/lib/plan";
import { cn } from "@/lib/utils";
import { paths } from "@/router";

export default function Pricing() {
	return (
		<SiteLayout>
			<Title>{pageTitle("Pricing")}</Title>
			<div class="flex flex-col gap-6">
				<PageHeader
					title="Pricing"
					description="One simple plan for shippers."
				/>
				<Card class="w-full max-w-md">
					<CardHeader>
						<h2 class="text-sm font-medium">Shipper plan</h2>
					</CardHeader>
					<CardContent class="flex flex-col gap-4">
						<p class="flex items-baseline gap-2">
							<span class="text-4xl font-semibold tracking-tight">
								{planPriceText()}
							</span>
							<span class="text-base text-muted-foreground">
								{PLAN_PERIOD_TEXT}
							</span>
						</p>
						<p class="text-base">
							Everything you need to book loads on Waypoint.
						</p>
						<a
							href={paths.login()}
							class={cn(
								buttonVariants(),
								"h-11 w-full text-sm sm:w-auto sm:px-6",
							)}
						>
							Get started
						</a>
					</CardContent>
				</Card>
				<p class="text-base text-muted-foreground">
					Drivers use Waypoint for free.
				</p>
			</div>
		</SiteLayout>
	);
}
