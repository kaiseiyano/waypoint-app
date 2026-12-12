import { Title } from "@solidjs/meta";
import { Loading } from "solid-js";
import { APP_NAME } from "@/lib/constants";
import { Router } from "./router";
import "./App.css";

export default function App() {
	return (
		<Router>
			{(props) => (
				<>
					<Title>{APP_NAME}</Title>
					<Loading fallback={<main class="px-4 py-12">Loading…</main>}>
						{props.children}
					</Loading>
				</>
			)}
		</Router>
	);
}
