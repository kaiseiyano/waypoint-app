import { For, Show } from "solid-js";
import { EmptyState } from "@/components/states";
import type { Warehouse } from "@/lib/domain";
import { formatDateTimeJst } from "@/lib/format";
import { palletsLabel } from "@/lib/view";
import { paths } from "@/router";

/** One card per warehouse, sorted by code as the API returns them, each with its free-space windows. */
export function WarehouseList(props: { warehouses: Warehouse[] }) {
	return (
		<Show
			when={props.warehouses.length > 0}
			fallback={
				<EmptyState
					title="No warehouses yet."
					description="Add one to pick loads up from it, and to tell Waypoint when it has free space."
				/>
			}
		>
			<ul class="flex flex-col gap-4">
				<For each={props.warehouses}>
					{(w) => (
						<li class="flex flex-col gap-3 border p-4">
							<div class="flex flex-wrap items-start gap-x-3 gap-y-1">
								<div class="flex min-w-0 flex-1 flex-col">
									<h2 class="text-lg leading-snug font-semibold">
										{w.place.name}
									</h2>
									<span class="text-sm text-muted-foreground">
										{w.warehouseId} · holds {palletsLabel(w.capacityPallets)}
									</span>
								</div>
								<a
									href={paths.shipper.warehouses(w.warehouseId)}
									class="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
								>
									Edit <span class="sr-only">{w.place.name}</span>
								</a>
							</div>
							<Show
								when={w.vacancies.length > 0}
								fallback={
									<p class="text-muted-foreground">No free space listed.</p>
								}
							>
								<ul class="flex flex-col gap-1">
									<For each={w.vacancies}>
										{(v) => (
											<li class="flex flex-wrap justify-between gap-x-3">
												<span>
													<time datetime={v.startsAt}>
														{formatDateTimeJst(v.startsAt)}
													</time>
													{" – "}
													<time datetime={v.endsAt}>
														{formatDateTimeJst(v.endsAt)}
													</time>
												</span>
												<span class="text-muted-foreground">
													{palletsLabel(v.availablePallets)} free
												</span>
											</li>
										)}
									</For>
								</ul>
							</Show>
						</li>
					)}
				</For>
			</ul>
		</Show>
	);
}
