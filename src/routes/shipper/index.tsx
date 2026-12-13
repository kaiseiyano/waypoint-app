import { Title } from "@solidjs/meta";
import { Errored, Loading, Show } from "solid-js";
import { BookingList, BookLink } from "@/components/BookingList";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import { useBookings } from "@/lib/data";

export default function ShipperHome() {
	const session = useSession();
	return (
		<div class="mx-auto flex max-w-7xl flex-col gap-6">
			<Title>{pageTitle("Your bookings")}</Title>
			<PageHeader
				title="Your bookings"
				description="Loads you've booked and where they are."
			/>
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<Show
						when={session()?.shipperId}
						fallback={
							<EmptyState title="Your account isn't linked to a shipper." />
						}
					>
						{(shipperId) => <Bookings shipperId={shipperId()} />}
					</Show>
				</Loading>
			</Errored>
		</div>
	);
}

function Bookings(props: { shipperId: string }) {
	const bookings = useBookings(() => props.shipperId);
	return (
		<div class="flex flex-col gap-4">
			<BookLink class="w-full sm:w-auto sm:self-start" />
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<BookingList bookings={bookings()} />
				</Loading>
			</Errored>
		</div>
	);
}
