/// <reference types="vite/client" />
/// <reference types="../file-routes.d.ts" />

interface ImportMetaEnv {
	readonly VITE_SUPABASE_URL?: string;
	readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
	/** Waypoint API base URL with the version prefix; empty means the mock API. */
	readonly VITE_API_URL?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
