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

// Alias or relative specifiers that end at a mock/fixtures module, or at the HTTP
// client or its polling streams: views reach the API only through @/lib/data.
const forbidden =
	/from\s+["'](?:@\/lib\/(?:api\/(?:mock|fixtures|rest|poll)|auth\/mock)|(?:\.{1,2}\/)+(?:(?:lib\/)?(?:api\/(?:mock|fixtures|rest|poll)|auth\/mock)|mock|fixtures))["']/;

// Views must not reach the Supabase SDK or client directly (alias or relative).
const supabaseImport =
	/from\s+["'](?:@supabase\/|(?:@\/lib\/|(?:\.{1,2}\/)+(?:lib\/)?)supabase(?:\/|["']))/;

describe("seams", () => {
	const files = Object.entries(sources);

	it("finds the view files", () => {
		expect(files.length).toBeGreaterThan(10);
	});

	it("no view imports a mock, fixtures, the REST client or its streams", () => {
		const offenders = files
			.filter(([, text]) => forbidden.test(text))
			.map(([path]) => path);
		expect(offenders).toEqual([]);
	});

	it("no view imports the Supabase SDK or client", () => {
		const offenders = files
			.filter(([, text]) => supabaseImport.test(text))
			.map(([path]) => path);
		expect(offenders).toEqual([]);
	});

	it("the supabase pattern catches the forbidden specifiers", () => {
		for (const spec of [
			"@supabase/supabase-js",
			"@/lib/supabase",
			"@/lib/supabase/database.types",
			"../lib/supabase",
			"../../lib/supabase/index",
		]) {
			expect(supabaseImport.test(`import x from "${spec}";`)).toBe(true);
		}
		for (const spec of ["@/lib/auth", "@/lib/api", "./supabase-like-name"]) {
			expect(supabaseImport.test(`import x from "${spec}";`)).toBe(false);
		}
	});

	it("the pattern catches the forbidden specifiers", () => {
		for (const spec of [
			"@/lib/api/mock",
			"@/lib/api/fixtures",
			"@/lib/api/rest",
			"@/lib/api/poll",
			"../lib/api/rest",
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
