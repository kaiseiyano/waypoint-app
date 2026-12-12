import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@/lib/domain";
import { ChatLog } from "./ChatLog";

const msg = (id: string, from: ChatMessage["from"]): ChatMessage => ({
	id,
	threadId: "S-01",
	sentAt: "2026-12-12T04:52:00Z",
	from,
	text: `text ${id}`,
});

describe("ChatLog", () => {
	it("labels senders and shows times", () => {
		render(() => (
			<ChatLog
				messages={[
					msg("a", "shipper"),
					msg("b", "assistant"),
					msg("c", "system"),
				]}
			/>
		));
		const log = screen.getByRole("log", { name: "Booking chat" });
		expect(log).toHaveTextContent("You");
		expect(log).toHaveTextContent("Waypoint");
		expect(log).toHaveTextContent("System");
		expect(log).toHaveTextContent("13:52");
	});
	it("shows an empty state", () => {
		render(() => <ChatLog messages={[]} />);
		expect(screen.getByText("No messages yet.")).toBeTruthy();
	});
});
