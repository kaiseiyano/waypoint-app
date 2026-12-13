import { Title } from "@solidjs/meta";
import { Errored, Loading, Show } from "solid-js";
import { PageHeader } from "@/components/PageHeader";
import { Placeholder } from "@/components/Placeholder";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";

export default function ShipperHome() {
	const session = useSession();
	return (
		<div class="mx-auto flex max-w-2xl flex-col gap-6">
			<Title>{pageTitle("Bookings")}</Title>
			<PageHeader
				title="Bookings"
				description="Book a load and follow its status."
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
						<Placeholder
							title="Booking form"
							description="Book a load: what, how many pallets, where from and to, and when."
						/>
					</Show>
				</Loading>
			</Errored>
		</div>
	);
}
