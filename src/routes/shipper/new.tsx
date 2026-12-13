import { Title } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import { Errored, Loading, Show } from "solid-js";
import { toast } from "solid-sonner";
import { BookingForm } from "@/components/BookingForm";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import { usePlaces } from "@/lib/data";
import type { Booking } from "@/lib/domain";
import { paths } from "@/router";

export default function NewBooking() {
	const session = useSession();
	const navigate = useNavigate();
	const onBooked = (booking: Booking) => {
		toast.success(`Booked ${booking.id}.`);
		navigate(paths.shipper());
	};
	return (
		<div class="mx-auto flex max-w-2xl flex-col gap-6">
			<Title>{pageTitle("Book a load")}</Title>
			<PageHeader
				title="Book a load"
				description="Tell us what you're sending and when. We'll find a truck."
			/>
			<a
				href={paths.shipper()}
				class="self-start text-sm font-semibold text-primary underline underline-offset-4"
			>
				Back to your bookings
			</a>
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
						{(shipperId) => (
							<Form shipperId={shipperId()} onBooked={onBooked} />
						)}
					</Show>
				</Loading>
			</Errored>
		</div>
	);
}

function Form(props: {
	shipperId: string;
	onBooked: (booking: Booking) => void;
}) {
	const places = usePlaces();
	return (
		<Errored
			fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
		>
			<Loading fallback={<LoadingState />}>
				<BookingForm
					shipperId={props.shipperId}
					places={places()}
					onBooked={props.onBooked}
				/>
			</Loading>
		</Errored>
	);
}
