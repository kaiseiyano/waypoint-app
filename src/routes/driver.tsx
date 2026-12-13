import type { RouteSectionProps } from "@solidjs/router";
import { AreaLayout } from "@/components/AreaLayout";
import { paths } from "@/router";

const nav = [
	{ label: "Schedule", href: paths.driver() },
	{ label: "Truck & shifts", href: paths.driver.profile() },
];

export default function DriverLayout(props: RouteSectionProps) {
	return (
		<AreaLayout role="driver" label="Driver" nav={nav}>
			{props.children}
		</AreaLayout>
	);
}
