import { Title } from "@solidjs/meta";
import { Errored, Loading } from "solid-js";
import { BookingList, BookLink } from "@/components/BookingList";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/states";
import { pageTitle } from "@/lib/constants";
import { useBookings } from "@/lib/data";

function Bookings() {
	const bookings = useBookings();
	return <BookingList bookings={bookings()} />;
}

export default function ShipperHome() {
	return (
		<div class="mx-auto flex max-w-2xl flex-col gap-6">
			<Title>{pageTitle("Your bookings")}</Title>
			<PageHeader
				title="Your bookings"
				description="Loads you've booked and where planning stands, newest first."
			/>
			<BookLink class="w-full sm:w-auto sm:self-start" />
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<Bookings />
				</Loading>
			</Errored>
		</div>
	);
}
