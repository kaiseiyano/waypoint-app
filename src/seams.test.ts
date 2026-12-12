import { describe, expect, it } from "vitest";

// Vite reads the sources as raw text (no node types needed). Tests and the
// generated Solid UI components are left out.
const sources = import.meta.glob<string>(
	[
		"./routes/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"!./components/ui/**",
		"!./**/*.test.{ts,tsx}",
		"!./**/*.d.ts",
	],
	{ query: "?raw", import: "default", eager: true },
);

// Alias or relative specifiers that end at a mock/fixtures module.
const forbidden =
	/from\s+["'](?:@\/lib\/(?:api\/(?:mock|fixtures)|auth\/mock)|(?:\.{1,2}\/)+(?:(?:lib\/)?(?:api\/(?:mock|fixtures)|auth\/mock)|mock|fixtures))["']/;

describe("seams", () => {
	const files = Object.entries(sources);

	it("finds the view files", () => {
		expect(files.length).toBeGreaterThan(10);
	});

	it("no view imports a mock or fixtures module", () => {
		const offenders = files
			.filter(([, text]) => forbidden.test(text))
			.map(([path]) => path);
		expect(offenders).toEqual([]);
	});

	it("the pattern catches the forbidden specifiers", () => {
		for (const spec of [
			"@/lib/api/mock",
			"@/lib/api/fixtures",
			"@/lib/auth/mock",
			"../lib/api/mock",
			"../../lib/auth/mock",
			"./mock",
		]) {
			expect(forbidden.test(`import x from "${spec}";`)).toBe(true);
		}
		expect(forbidden.test(`import { createApi } from "@/lib/api";`)).toBe(
			false,
		);
	});
});
