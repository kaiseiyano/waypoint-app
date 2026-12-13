import { For, Show } from "solid-js";
import {
	NativeSelect,
	NativeSelectOption,
} from "@/components/ui/native-select";
import type { Place } from "@/lib/domain";
import { KNOWN_PLACES, matchKnownPlace, STORED_PLACE } from "@/lib/places";

/**
 * A select over the known places. A saved place that isn't one of them stays as its own
 * "Current: …" option, so editing never loses it. Values: a known place key, or STORED_PLACE.
 */
export function PlaceSelect(props: {
	id: string;
	value: string;
	storedPlace?: Place;
	onChange: (value: string) => void;
	disabled?: boolean;
	invalid?: boolean;
	describedBy?: string;
}) {
	return (
		<NativeSelect
			id={props.id}
			data-field-border=""
			data-field-text=""
			value={props.value}
			disabled={props.disabled}
			aria-invalid={props.invalid ? "true" : undefined}
			aria-describedby={props.describedBy}
			onChange={(e) => props.onChange(e.currentTarget.value)}
		>
			<NativeSelectOption value="">Choose a place</NativeSelectOption>
			<Show
				when={
					props.storedPlace && !matchKnownPlace(props.storedPlace)
						? props.storedPlace
						: undefined
				}
			>
				{(place) => (
					<NativeSelectOption value={STORED_PLACE}>
						Current: {place().name}
					</NativeSelectOption>
				)}
			</Show>
			<For each={KNOWN_PLACES}>
				{(p) => <NativeSelectOption value={p.key}>{p.name}</NativeSelectOption>}
			</For>
		</NativeSelect>
	);
}
