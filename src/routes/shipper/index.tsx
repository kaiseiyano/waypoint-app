import { Title } from "@solidjs/meta";
import { Errored, Loading, Show } from "solid-js";
import { ChatLog } from "@/components/ChatLog";
import { Placeholder } from "@/components/Placeholder";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import { useMessages } from "@/lib/data";

function Messages(props: { shipperId: string }) {
	const messages = useMessages(() => props.shipperId);
	return <ChatLog messages={messages()} />;
}

export default function ShipperHome() {
	const session = useSession();
	return (
		<div class="mx-auto flex max-w-2xl flex-col gap-6">
			<Title>{pageTitle("Chat")}</Title>
			<div>
				<h1 class="text-lg font-medium">Chat</h1>
				<p class="mt-1 text-muted-foreground">Your booking chat.</p>
			</div>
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
						{(id) => <Messages shipperId={id()} />}
					</Show>
				</Loading>
			</Errored>
			<Placeholder
				title="Message composer"
				description="Type an order, e.g. 3 pallets of rice, ready 2pm, Toyama to Niigata."
			/>
		</div>
	);
}
