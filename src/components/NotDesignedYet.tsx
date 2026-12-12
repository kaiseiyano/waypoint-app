import { Title } from "@solidjs/meta";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/states";
import { pageTitle } from "@/lib/constants";

export function NotDesignedYet(props: { title: string }) {
	return (
		<div class="flex flex-col gap-6">
			<Title>{pageTitle(props.title)}</Title>
			<PageHeader
				title={props.title}
				description="This page isn't designed yet."
			/>
			<div class="border">
				<EmptyState title="Coming soon" />
			</div>
		</div>
	);
}
