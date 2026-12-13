/**
 * Guards the `?next=` redirect against open redirects.
 * Returns `next` only when it is a same-site path, otherwise "/".
 */
export function safeNextPath(next: unknown): string {
	if (typeof next !== "string") return "/";
	if (!next.startsWith("/") || next.startsWith("//")) return "/";
	for (const ch of next) {
		const code = ch.codePointAt(0)!;
		// Backslash ("/\" acts like "//" in browsers), whitespace and control characters.
		if (
			ch === "\\" ||
			code <= 0x20 ||
			(code >= 0x7f && code <= 0xa0) ||
			code === 0x2028 ||
			code === 0x2029
		)
			return "/";
	}
	return next;
}
