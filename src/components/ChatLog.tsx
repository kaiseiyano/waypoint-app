import { For, Show } from "solid-js";
import { EmptyState } from "@/components/states";
import type { ChatMessage } from "@/lib/domain";
import { formatTimeJst } from "@/lib/format";
import { cn } from "@/lib/utils";

function senderName(from: ChatMessage["from"]): string {
	switch (from) {
		case "shipper":
			return "You";
		case "assistant":
			return "Waypoint";
		case "system":
			return "System";
	}
}

export function ChatLog(props: { messages: ChatMessage[] }) {
	return (
		<Show
			when={props.messages.length > 0}
			fallback={<EmptyState title="No messages yet." />}
		>
			<ul role="log" aria-label="Booking chat" class="flex flex-col gap-2">
				<For each={props.messages}>
					{(m) => (
						<li
							class={cn(
								"flex max-w-[80%] flex-col gap-1 border p-3",
								m.from === "shipper" &&
									"self-end bg-primary text-primary-foreground",
								m.from === "assistant" && "self-start bg-muted",
								m.from === "system" &&
									"self-center border-transparent text-center text-muted-foreground",
							)}
						>
							<span class="sr-only">{senderName(m.from)}</span>
							<p>{m.text}</p>
							<time datetime={m.sentAt} class="text-xs opacity-70">
								{formatTimeJst(m.sentAt)}
							</time>
						</li>
					)}
				</For>
			</ul>
		</Show>
	);
}
