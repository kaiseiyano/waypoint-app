import { Title } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import { Errored, Loading } from "solid-js";
import { toast } from "solid-sonner";
import { DriverForm } from "@/components/DriverForm";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/states";
import { pageTitle } from "@/lib/constants";
import { useDriver, useSaveDriver } from "@/lib/data";
import { paths } from "@/router";

function Form() {
	const navigate = useNavigate();
	const driver = useDriver();
	const save = useSaveDriver(driver);
	return (
		<DriverForm
			initial={driver()}
			onSave={save}
			onSaved={() => {
				toast.success("Saved.");
				navigate(paths.driver());
			}}
		/>
	);
}

export default function DriverProfile() {
	return (
		<div class="mx-auto flex max-w-2xl flex-col gap-6">
			<Title>{pageTitle("Truck & shifts")}</Title>
			<PageHeader
				title="Truck & shifts"
				description="Waypoint plans your trips around your truck and the shifts you list here."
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
