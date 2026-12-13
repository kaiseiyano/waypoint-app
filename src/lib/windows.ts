// Time-window rows as the warehouse and driver forms hold them: JST datetime-local strings.
// Same rules as the backend's check_windows: each window starts before it ends, and no two
// overlap (one may start exactly when another ends).
import type { TimeWindow } from "./domain";
import { jstLocalToIso } from "./format";

export interface WindowRow {
	startsAt: string;
	endsAt: string;
}

export type WindowRowErrors = Partial<Record<keyof WindowRow, string>>;

/**
 * Each row as UTC ISO (null when a time is missing or invalid) and its problems, index for index.
 * An overlap is reported on the later window's start.
 */
export function checkWindowRows(rows: readonly WindowRow[]): {
	windows: (TimeWindow | null)[];
	errors: WindowRowErrors[];
} {
	const errors: WindowRowErrors[] = rows.map(() => ({}));
	const windows = rows.map((row, i): TimeWindow | null => {
		const startsAt = jstLocalToIso(row.startsAt);
		const endsAt = jstLocalToIso(row.endsAt);
		if (!row.startsAt.trim()) errors[i].startsAt = "Choose when it starts.";
		else if (!startsAt) errors[i].startsAt = "Enter a date and time.";
		if (!row.endsAt.trim()) errors[i].endsAt = "Choose when it ends.";
		else if (!endsAt) errors[i].endsAt = "Enter a date and time.";
		if (!startsAt || !endsAt) return null;
		if (Date.parse(endsAt) <= Date.parse(startsAt)) {
			errors[i].endsAt = "End must be after start.";
			return null;
		}
		return { startsAt, endsAt };
	});
	const ordered = windows
		.map((w, index) => ({ w, index }))
		.filter((x): x is { w: TimeWindow; index: number } => x.w !== null)
		.sort((a, b) => Date.parse(a.w.startsAt) - Date.parse(b.w.startsAt));
	let latestEnd = -Infinity;
	for (const { w, index } of ordered) {
		if (Date.parse(w.startsAt) < latestEnd)
			errors[index].startsAt ??= "This overlaps another window.";
		latestEnd = Math.max(latestEnd, Date.parse(w.endsAt));
	}
	return { windows, errors };
}

/** True when every field of the row is blank: the forms ignore such rows. */
export function isBlankRow(row: object): boolean {
	return Object.values(row).every(
		(v) => typeof v !== "string" || v.trim() === "",
	);
}

/** The backend's check_windows on already-typed windows: a message, or null. */
export function checkWindows(windows: readonly TimeWindow[]): string | null {
	const spans = windows
		.map((w) => [Date.parse(w.startsAt), Date.parse(w.endsAt)] as const)
		.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	if (spans.some(([s, e]) => !(s < e)))
		return "A window must start before it ends.";
	for (let i = 1; i < spans.length; i++)
		if (spans[i - 1][1] > spans[i][0]) return "Time windows must not overlap.";
	return null;
}

/** The backend's place check: a name and [longitude, latitude] in range. */
export function checkPlace(place: {
	name?: unknown;
	lngLat?: unknown;
}): string | null {
	if (typeof place?.name !== "string" || !place.name.trim())
		return "A place name is required.";
	const [lng, lat] = Array.isArray(place.lngLat) ? place.lngLat : [];
	if (
		typeof lng !== "number" ||
		typeof lat !== "number" ||
		!Number.isFinite(lng) ||
		!Number.isFinite(lat) ||
		lng < -180 ||
		lng > 180 ||
		lat < -90 ||
		lat > 90
	)
		return "Expected [longitude, latitude] in degrees.";
	return null;
}
