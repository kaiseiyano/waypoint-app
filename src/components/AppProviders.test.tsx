import { render, screen } from "@solidjs/testing-library";
import { Errored, flush, Loading } from "solid-js";
import { describe, expect, it } from "vitest";
import { defaultFixtures } from "@/lib/api/fixtures";
import { createMockApi } from "@/lib/api/mock";
import { useSession } from "@/lib/auth";
import { createMockAuth, demoShipperSession } from "@/lib/auth/mock";
import { useBooking, useBookings } from "@/lib/data";
import { AppProviders } from "./AppProviders";
import { ErrorState, LoadingState } from "./states";

const api = () =>
	createMockApi(defaultFixtures, {
		latencyMs: 0,
		caller: () => ({ role: "shipper", shipperId: "S-01" }),
	});
const ownBookings = defaultFixtures.bookings.filter((r) => r.owner === "S-01");
const auth = () => createMockAuth(demoShipperSession, { latencyMs: 0 });

function Probe() {
	const session = useSession();
	const bookings = useBookings();
	return (
		<p>
			{session()?.displayName}:{bookings().length}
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
		const expected = `${demoShipperSession.displayName}:${ownBookings.length}`;
		expect(await screen.findByText(expected)).toBeTruthy();
	});

	it("routes an async API error to the Errored boundary", async () => {
		function Missing() {
			const booking = useBooking(() => "B-9999");
			return <p>{booking().id}</p>;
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
		expect(await screen.findByText("Booking B-9999 not found.")).toBeTruthy();
		expect(screen.getByText("Try again")).toBeTruthy();
	});
});
