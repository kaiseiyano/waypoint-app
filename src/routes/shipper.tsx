import type { RouteSectionProps } from "@solidjs/router";
import { AreaLayout } from "@/components/AreaLayout";
import { paths } from "@/router";

const nav = [
	{ label: "Your bookings", href: paths.shipper() },
	{ label: "Book a load", href: paths.shipper.new() },
	{ label: "Warehouses", href: paths.shipper.warehouses() },
];

export default function ShipperLayout(props: RouteSectionProps) {
	return (
		<AreaLayout role="shipper" label="Shipper" nav={nav}>
			{props.children}
		</AreaLayout>
	);
}
