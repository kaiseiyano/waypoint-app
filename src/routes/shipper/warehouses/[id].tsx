import { Title } from "@solidjs/meta";
import { type RouteSectionProps, useNavigate } from "@solidjs/router";
import { Errored, Loading, Show } from "solid-js";
import { toast } from "solid-sonner";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { WarehouseForm } from "@/components/WarehouseForm";
import { pageTitle } from "@/lib/constants";
import { useSaveWarehouse, useWarehouses } from "@/lib/data";
import { paths } from "@/router";

function Form(props: { id: string }) {
	const navigate = useNavigate();
	const warehouses = useWarehouses();
	const save = useSaveWarehouse(warehouses);
	// The API has no single-warehouse read: the list is the source.
	const warehouse = () =>
		warehouses().find((w) => w.warehouseId === props.id) ?? null;
	return (
		<Show
			when={warehouse()}
			fallback={
				<EmptyState
					title="We couldn't find that warehouse."
					description="It may belong to another account."
				/>
			}
		>
			{(w) => (
				<WarehouseForm
					initial={w()}
					existingIds={[]}
					onSave={save}
					onSaved={(id) => {
						toast.success(`Saved ${id}.`);
						navigate(paths.shipper.warehouses());
					}}
				/>
			)}
		</Show>
	);
}

export default function EditWarehouse(props: RouteSectionProps) {
	return (
		<div class="mx-auto flex max-w-2xl flex-col gap-6">
			<Title>{pageTitle(`Warehouse ${props.params.id ?? ""}`)}</Title>
			<a
				href={paths.shipper.warehouses()}
				class="self-start text-base font-medium underline underline-offset-4"
			>
				← Warehouses
			</a>
			<PageHeader
				title={`Edit ${props.params.id ?? ""}`}
				description="Saving replaces the warehouse and all its free space."
			/>
			<Errored
				fallback={(err, reset) => <ErrorState error={err()} reset={reset} />}
			>
				<Loading fallback={<LoadingState />}>
					<Form id={props.params.id ?? ""} />
				</Loading>
			</Errored>
		</div>
	);
}
