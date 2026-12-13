import { MONTHLY_PLAN_YEN } from "@/lib/constants";
import { formatYen } from "@/lib/format";

/** The shipper plan's price as shown to people: "¥4,500". */
export function planPriceText(): string {
	return formatYen(MONTHLY_PLAN_YEN);
}

/** The shipper plan's price with its period: "¥4,500 / month". */
export function planPriceWithPeriodText(): string {
	return `${planPriceText()} ${PLAN_PERIOD_TEXT}`;
}

/** The period shown beside the price: "/ month". */
export const PLAN_PERIOD_TEXT = "/ month";
