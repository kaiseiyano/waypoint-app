import type { RouteSectionProps } from "@solidjs/router";
import { AreaLayout } from "@/components/AreaLayout";

export default function DriverLayout(props: RouteSectionProps) {
	return (
		<AreaLayout role="driver" label="Driver">
			{props.children}
		</AreaLayout>
	);
}
