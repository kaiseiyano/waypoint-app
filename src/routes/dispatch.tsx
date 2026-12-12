import type { RouteSectionProps } from "@solidjs/router";
import { AreaLayout } from "@/components/AreaLayout";
import { dispatchNav } from "@/lib/nav";
export default function DispatchLayout(props: RouteSectionProps) {
	return (
		<AreaLayout role="dispatcher" label="Dispatcher" nav={dispatchNav}>
			{props.children}
		</AreaLayout>
	);
}
