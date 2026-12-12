import { Title } from "@solidjs/meta";
import { Errored, Loading } from "solid-js";
import { Placeholder } from "@/components/Placeholder";
import { ErrorState, LoadingState } from "@/components/states";
import { TripsTable } from "@/components/TripsTable";
import { pageTitle } from "@/lib/constants";
import { useTrips } from "@/lib/data";

function ReturnTrips() {
	const trips = useTrips();
	return <TripsTable trips={trips()} />;
}

export default function DispatchHome() {
	return (
		<div class="flex flex-col gap-6">
			<Title>{pageTitle("Dispatch")}</Title>
			<div>
				<h1 class="text-lg font-medium">Dispatch</h1>
				<p class="mt-1 text-muted-foreground">
					Trips, the map and match proposals.
				</p>
			</div>
			<Placeholder
				title="Summary figures"
				description="Return trips today, average load before and after matching, open bookings and proposed matches."
			/>
			<div class="grid gap-6 lg:grid-cols-3">
				<Placeholder
					class="min-h-96 lg:col-span-2"
					title="Corridor map"
					description="Return routes, detour zones, bookings and road closures, drawn with deck.gl over MapLibre."
				/>
				<Placeholder
					title="Match proposals"
					description="The selected trip's proposed bookings: load before and after, added time, price and driver bonus, with Approve."
				/>
			</div>
			<section aria-labelledby="return-trips" class="flex flex-col gap-2">
				<h2 id="return-trips" class="text-base font-medium">
					Return trips today
				</h2>
				<Errored
					fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
				>
					<Loading fallback={<LoadingState />}>
						<ReturnTrips />
					</Loading>
				</Errored>
			</section>
		</div>
	);
}
