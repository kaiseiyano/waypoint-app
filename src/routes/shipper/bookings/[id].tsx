import { Title } from "@solidjs/meta";
import type { RouteSectionProps } from "@solidjs/router";
import { Errored, Loading, Show } from "solid-js";
import { BookingDetail } from "@/components/BookingDetail";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { NotFoundError } from "@/lib/api";
import { pageTitle } from "@/lib/constants";
import { useBooking, useWarehouses } from "@/lib/data";
import { paths } from "@/router";

function Detail(props: { id: string }) {
	const booking = useBooking(() => props.id);
	const warehouses = useWarehouses();
	return (
		<>
			<PageHeader title={booking().load.cargo} description={props.id} />
			<BookingDetail booking={booking()} warehouses={warehouses()} />
		</>
	);
}

export default function BookingPage(props: RouteSectionProps) {
	return (
		<div class="mx-auto flex max-w-2xl flex-col gap-6">
			<Title>{pageTitle(`Booking ${props.params.id ?? ""}`)}</Title>
			<a
				href={paths.shipper()}
				class="self-start text-base font-medium underline underline-offset-4"
			>
				← Your bookings
			</a>
			<Errored
				fallback={(err, reset) => (
					<Show
						when={err() instanceof NotFoundError}
						fallback={<ErrorState error={err()} reset={reset} />}
					>
						<EmptyState
							title="We couldn't find that booking."
							description="It may belong to another account."
						/>
					</Show>
				)}
			>
				<Loading fallback={<LoadingState />}>
					<Detail id={props.params.id ?? ""} />
				</Loading>
			</Errored>
		</div>
	);
}
