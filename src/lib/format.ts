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
