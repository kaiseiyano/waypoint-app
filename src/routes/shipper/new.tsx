import { Title } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import { Errored, Loading } from "solid-js";
import { toast } from "solid-sonner";
import { BookingForm } from "@/components/BookingForm";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/states";
import { pageTitle } from "@/lib/constants";
import { useWarehouses } from "@/lib/data";
import type { BookingSummary } from "@/lib/domain";
import { paths } from "@/router";

function Form(props: { onBooked: (booking: BookingSummary) => void }) {
	const warehouses = useWarehouses();
	return <BookingForm warehouses={warehouses()} onBooked={props.onBooked} />;
}

export default function NewBooking() {
	const navigate = useNavigate();
	const onBooked = (booking: BookingSummary) => {
		toast.success(`Booked ${booking.id}.`);
		navigate(paths.shipper.bookings(booking.id));
	};
	// Page box as on the driver page; BookingForm caps its own width so the fields stay readable.
	return (
		<div class="mx-auto flex max-w-7xl flex-col gap-6">
			<Title>{pageTitle("Book a load")}</Title>
			<PageHeader
				title="Book a load"
				description="Tell us what you're sending and when. We'll find a truck."
			/>
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<Form onBooked={onBooked} />
				</Loading>
			</Errored>
		</div>
	);
}
