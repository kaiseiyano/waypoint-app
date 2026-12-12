import { paths } from "@/router";

export interface NavItem {
	label: string;
	href: string;
}

/** The dispatcher console's navigation, in display order. */
export const dispatchNav: NavItem[] = [
	{ label: "Dispatch", href: paths.dispatch() },
	{ label: "Bookings", href: paths.dispatch.bookings() },
	{ label: "Trips", href: paths.dispatch.trips() },
	{ label: "Feeder runs", href: paths.dispatch["feeder-runs"]() },
	{ label: "Billing", href: paths.dispatch.billing() },
];
