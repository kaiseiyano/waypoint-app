import { Title } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import { createEffect, createMemo } from "solid-js";
import { AuthCard } from "@/components/AuthCard";
import { Spinner } from "@/components/ui/spinner";
import { useSession } from "@/lib/auth";
import { pageTitle } from "@/lib/constants";
import { homePathFor } from "@/lib/landing";
import { paths } from "@/router";

// Nothing lives here: signed out goes to sign-in, signed in to their start page.
export default function Home() {
	const session = useSession();
	const navigate = useNavigate();
	const target = createMemo(() => {
		const s = session();
		return s ? homePathFor(s) : paths.login();
	});
	createEffect(target, (path) => navigate(path, { replace: true }));

	return (
		<AuthCard title="Just a moment…">
			<Title>{pageTitle("Home")}</Title>
			<Spinner class="size-5" aria-label="Loading" />
		</AuthCard>
	);
}
