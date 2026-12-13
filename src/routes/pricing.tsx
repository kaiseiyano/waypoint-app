import { Title } from "@solidjs/meta";
import { PageHeader } from "@/components/PageHeader";
import { SiteLayout } from "@/components/SiteLayout";
import { pageTitle } from "@/lib/constants";

export default function Pricing() {
	return (
		<SiteLayout>
			<Title>{pageTitle("Pricing")}</Title>
			<PageHeader title="Pricing" />
		</SiteLayout>
	);
}
