import { For, Show } from "solid-js";
import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { Trip } from "@/lib/domain";
import { formatPercent, formatTimeJst } from "@/lib/format";
import {
	loadRatio,
	routeLabel,
	tripStatusBadgeVariant,
	tripStatusLabel,
	truckTypeLabel,
} from "@/lib/view";

export function TripsTable(props: { trips: Trip[] }) {
	return (
		<Show
			when={props.trips.length > 0}
			fallback={<EmptyState title="No return trips today." />}
		>
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Trip</TableHead>
						<TableHead>Route</TableHead>
						<TableHead>Departs</TableHead>
						<TableHead>Truck</TableHead>
						<TableHead>Load now</TableHead>
						<TableHead>Status</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					<For each={props.trips}>
						{(trip) => (
							<TableRow>
								<TableHead scope="row" class="h-auto p-2">
									{trip.id}
								</TableHead>
								<TableCell>{routeLabel(trip)}</TableCell>
								<TableCell>{formatTimeJst(trip.departsAt)}</TableCell>
								<TableCell>{truckTypeLabel(trip.truckType)}</TableCell>
								<TableCell>
									{formatPercent(
										loadRatio(trip.loadPallets, trip.capacityPallets),
									)}
								</TableCell>
								<TableCell>
									<Badge variant={tripStatusBadgeVariant(trip.status)}>
										{tripStatusLabel(trip.status)}
									</Badge>
								</TableCell>
							</TableRow>
						)}
					</For>
				</TableBody>
			</Table>
		</Show>
	);
}
