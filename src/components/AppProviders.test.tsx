import { render, screen } from "@solidjs/testing-library";
import { Errored, flush, Loading } from "solid-js";
import { describe, expect, it } from "vitest";
import { defaultFixtures } from "@/lib/api/fixtures";
import { createMockApi } from "@/lib/api/mock";
import { useSession } from "@/lib/auth";
import { createMockAuth, demoShipperSession } from "@/lib/auth/mock";
import { useTrip, useTrips } from "@/lib/data";
import { AppProviders } from "./AppProviders";
import { ErrorState, LoadingState } from "./states";

const api = () => createMockApi(defaultFixtures, { latencyMs: 0 });
const auth = () => createMockAuth(demoShipperSession, { latencyMs: 0 });

function Probe() {
	const session = useSession();
	const trips = useTrips();
	return (
		<p>
			{session()?.displayName}:{trips().length}
		</p>
	);
}

describe("AppProviders", () => {
	it("delivers the injected api and auth client", async () => {
		render(() => (
			<AppProviders api={api()} auth={auth()}>
				<Loading fallback={<LoadingState />}>
					<Probe />
				</Loading>
			</AppProviders>
		));
		flush();
		const expected = `${demoShipperSession.displayName}:${defaultFixtures.trips.length}`;
		expect(await screen.findByText(expected)).toBeTruthy();
	});

	it("routes an async API error to the Errored boundary", async () => {
		function Missing() {
			const trip = useTrip(() => "T-999");
			return <p>{trip().id}</p>;
		}
		render(() => (
			<AppProviders api={api()} auth={auth()}>
				<Errored
					fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
				>
					<Loading fallback={<LoadingState />}>
						<Missing />
					</Loading>
				</Errored>
			</AppProviders>
		));
		flush();
		expect(await screen.findByText("Trip T-999 not found")).toBeTruthy();
		expect(screen.getByText("Try again")).toBeTruthy();
	});
});
