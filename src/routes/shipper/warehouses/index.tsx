import { Title } from "@solidjs/meta";
import { Errored, Loading } from "solid-js";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/states";
import { buttonVariants } from "@/components/ui/button";
import { WarehouseList } from "@/components/WarehouseList";
import { pageTitle } from "@/lib/constants";
import { useWarehouses } from "@/lib/data";
import { cn } from "@/lib/utils";
import { paths } from "@/router";

function Warehouses() {
	const warehouses = useWarehouses();
	return <WarehouseList warehouses={warehouses()} />;
}

export default function WarehousesPage() {
	return (
		<div class="mx-auto flex max-w-2xl flex-col gap-6">
			<Title>{pageTitle("Warehouses")}</Title>
			<PageHeader
				title="Warehouses"
				description="Where you pick loads up, and when each has free space for others."
			/>
			<a
				href={paths.shipper.warehouses.new()}
				class={cn(
					buttonVariants({ size: "lg" }),
					"h-12 w-full text-base sm:w-auto sm:self-start",
				)}
			>
				Add a warehouse
			</a>
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<Warehouses />
				</Loading>
			</Errored>
		</div>
	);
}
