import type { RouteSectionProps } from "@solidjs/router";
import { AreaLayout } from "@/components/AreaLayout";

export default function ShipperLayout(props: RouteSectionProps) {
	return (
		<AreaLayout role="shipper" label="Shipper">
			{props.children}
		</AreaLayout>
	);
}
