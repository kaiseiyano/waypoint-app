import { isServer } from "@solidjs/web";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export type { Database };

export interface SupabaseEnv {
	url: string;
	publishableKey: string;
}

/**
 * Reads the Supabase settings from Vite env vars. Returns null when either is
 * missing or empty.
 *
 * Only the public publishable (or legacy anon) key belongs in VITE_ vars.
 * Never put the secret or service_role key here: VITE_ vars are shipped to the
 * browser, and that key bypasses row level security.
 */
export function readSupabaseEnv(
	env: {
		readonly VITE_SUPABASE_URL?: string;
		readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
	} = import.meta.env,
): SupabaseEnv | null {
	const url = env.VITE_SUPABASE_URL?.trim();
	const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
	if (!url || !publishableKey) return null;
	return { url, publishableKey };
}

let client: SupabaseClient<Database> | null = null;

/**
 * The one browser Supabase client, created on first call. Returns null on the
 * server (the build prerenders in Node) and when the env vars are not set.
 */
export function getSupabase(): SupabaseClient<Database> | null {
	if (isServer) return null;
	if (client) return client;
	const env = readSupabaseEnv();
	if (!env) return null;
	client = createClient<Database>(env.url, env.publishableKey, {
		auth: {
			flowType: "pkce",
			persistSession: true,
			autoRefreshToken: true,
			detectSessionInUrl: true,
		},
	});
	return client;
}

export function isSupabaseConfigured(): boolean {
	return readSupabaseEnv() !== null;
}
