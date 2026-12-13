import type { IsoDateTime } from "./domain";

const yenFormat = new Intl.NumberFormat("ja-JP", {
	style: "currency",
	currency: "JPY",
});
const timeFormat = new Intl.DateTimeFormat("ja-JP", {
	timeZone: "Asia/Tokyo",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

/** "¥2,040" with the half-width yen sign (U+00A5). Throws RangeError for non-integers. */
export function formatYen(yen: number): string {
	if (!Number.isInteger(yen))
		throw new RangeError(`Yen must be an integer, got ${yen}`);
	return yenFormat.format(yen).replace(/￥/g, "¥");
}

/** 24-hour "HH:mm" in Asia/Tokyo. */
export function formatTimeJst(iso: IsoDateTime): string {
	return timeFormat.format(new Date(iso));
}

/** Whole-number percent, e.g. 0.271 -> "27%". */
export function formatPercent(ratio: number): string {
	return `${Math.round(ratio * 100)}%`;
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const dateTimeFormat = new Intl.DateTimeFormat("ja-JP", {
	timeZone: "Asia/Tokyo",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});
const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * A datetime-local value ("YYYY-MM-DDTHH:mm", optional ":ss") read as JST and
 * returned as UTC ISO without milliseconds. Null for empty, malformed or
 * impossible values. JST has no daylight saving, so a fixed offset is exact.
 */
export function jstLocalToIso(local: string): IsoDateTime | null {
	const m = LOCAL_PATTERN.exec(local.trim());
	if (!m) return null;
	const [y, mo, d, h, mi, s] = m.slice(1).map((x) => (x ? Number(x) : 0));
	const utc = Date.UTC(y, mo - 1, d, h, mi, s);
	const check = new Date(utc);
	if (
		check.getUTCFullYear() !== y ||
		check.getUTCMonth() !== mo - 1 ||
		check.getUTCDate() !== d ||
		check.getUTCHours() !== h ||
		check.getUTCMinutes() !== mi ||
		check.getUTCSeconds() !== s
	)
		return null;
	return new Date(utc - JST_OFFSET_MS).toISOString().replace(".000Z", "Z");
}

/** "YYYY-MM-DDTHH:mm" in JST, for datetime-local values, min and max. */
export function isoToJstLocal(iso: IsoDateTime): string {
	return new Date(new Date(iso).getTime() + JST_OFFSET_MS)
		.toISOString()
		.slice(0, 16);
}

/** "MM/dd HH:mm" in Asia/Tokyo, e.g. "12/12 14:00". */
export function formatDateTimeJst(iso: IsoDateTime): string {
	const parts = dateTimeFormat.formatToParts(new Date(iso));
	const part = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((p) => p.type === type)?.value ?? "";
	return `${part("month")}/${part("day")} ${part("hour")}:${part("minute")}`;
}
