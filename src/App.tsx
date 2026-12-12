import { Title } from "@solidjs/meta";
import { Errored, Loading } from "solid-js";
import { AppProviders } from "@/components/AppProviders";
import { ErrorState, LoadingState } from "@/components/states";
import { Toaster } from "@/components/ui/sonner";
import { APP_NAME } from "@/lib/constants";
import { Router } from "./router";
import "./App.css";

export default function App() {
	return (
		<AppProviders>
			<Router>
				{(props) => (
					<>
						<Title>{APP_NAME}</Title>
						<Errored
							fallback={(err, reset) => (
								<ErrorState error={err()} reset={reset} />
							)}
						>
							<Loading fallback={<LoadingState />}>{props.children}</Loading>
						</Errored>
						<Toaster />
					</>
				)}
			</Router>
		</AppProviders>
	);
}
