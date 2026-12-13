import { Title } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import { createEffect, Loading, Show } from "solid-js";
import { AuthCard } from "@/components/AuthCard";
import { Landing } from "@/components/Landing";
import { SiteLayout } from "@/components/SiteLayout";
import { Spinner } from "@/components/ui/spinner";
import { useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import { homePathFor } from "@/lib/landing";

function Redirecting(props: { path: string }) {
	const navigate = useNavigate();
	createEffect(
		() => props.path,
		(path) => navigate(path, { replace: true }),
	);
	return <Pending />;
}

function Pending() {
	return (
		<AuthCard title="Just a moment…">
			<Title>{pageTitle("Home")}</Title>
			<Spinner class="size-5" aria-label="Loading" />
		</AuthCard>
	);
}

// Signed out sees the landing page; signed in goes to their start page.
export default function Home() {
	const session = useSession();
	return (
		<Loading fallback={<Pending />}>
			<Show
				when={session()}
				fallback={
					<SiteLayout>
						<Title>{pageTitle("Home")}</Title>
						<Landing />
					</SiteLayout>
				}
			>
				{(s) => <Redirecting path={homePathFor(s())} />}
			</Show>
		</Loading>
	);
}
