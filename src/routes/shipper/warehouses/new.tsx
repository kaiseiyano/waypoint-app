import { Title } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import { Errored, Loading, Show } from "solid-js";
import { toast } from "solid-sonner";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/states";
import { WarehouseForm } from "@/components/WarehouseForm";
import { pageTitle } from "@/lib/constants";
import { useSaveWarehouse, useWarehouses } from "@/lib/data";
import { paths } from "@/router";

function Form() {
	const navigate = useNavigate();
	const warehouses = useWarehouses();
	const save = useSaveWarehouse(warehouses);
	// Read the list while rendering, so <Loading> holds the form until it is there:
	// the form checks new codes against it, and a first read after render would
	// find it still loading.
	return (
		<Show when={warehouses()}>
			{(list) => (
				<WarehouseForm
					initial={null}
					existingIds={list().map((w) => w.warehouseId)}
					onSave={save}
					onSaved={(id) => {
						toast.success(`Added ${id}.`);
						navigate(paths.shipper.warehouses());
					}}
				/>
			)}
		</Show>
	);
}

export default function NewWarehouse() {
	return (
		<div class="mx-auto flex max-w-2xl flex-col gap-6">
			<Title>{pageTitle("Add a warehouse")}</Title>
			<PageHeader
				title="Add a warehouse"
				description="Where it is, how much it holds, and when it has free space."
			/>
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<Form />
				</Loading>
			</Errored>
		</div>
	);
}
