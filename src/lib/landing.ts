import { safeNextPath } from "@/lib/auth/next";
import type { Role, Session } from "@/lib/domain";
import { paths } from "@/router";

const areaPath: Record<Role, () => string> = {
	dispatcher: () => paths.dispatch(),
	shipper: () => paths.shipper(),
	driver: () => paths.driver(),
};

/** Where a signed-in user starts: welcome (no role yet), their one area, or the launcher. */
export function homePathFor(session: Pick<Session, "roles">): string {
	const { roles } = session;
	if (roles.length === 0) return paths.welcome();
	if (roles.length === 1) return areaPath[roles[0]]();
	return paths();
}

const authPaths = () => [paths.login(), paths.auth.callback(), paths.welcome()];

/** True for the sign-in pages themselves, which are never a sensible place to land. */
function isAuthPage(path: string): boolean {
	const pathname = path.split(/[?#]/)[0];
	return authPaths().some(
		(p) => pathname === p || pathname.startsWith(`${p}/`),
	);
}

/** `next` as a safe in-app path, or "/" when it is missing, unsafe or an auth page. */
export function cleanNext(next: unknown): string {
	const safe = safeNextPath(next);
	return isAuthPage(safe) ? "/" : safe;
}

/** `/login` with `?next=` carried (only when it is not "/"). */
export function loginPath(next?: unknown): string {
	const n = cleanNext(next);
	return n === "/"
		? paths.login()
		: `${paths.login()}?next=${encodeURIComponent(n)}`;
}

/** Where to go once `session` is signed in. Never returns an auth page for a user with roles. */
export function postSignInPath(
	session: Pick<Session, "roles">,
	next?: unknown,
): string {
	const n = cleanNext(next);
	if (session.roles.length === 0)
		return n === "/"
			? paths.welcome()
			: `${paths.welcome()}?next=${encodeURIComponent(n)}`;
	return n !== "/" ? n : homePathFor(session);
}
