import { safeNextPath } from "@/lib/auth/next";
import type { Role, Session } from "@/lib/domain";
import { paths } from "@/router";

const areaPath: Record<Role, () => string> = {
	shipper: () => paths.shipper(),
	driver: () => paths.driver(),
};

/** Where a signed-in user starts: welcome (no role yet) or their one area. */
export function homePathFor(session: Pick<Session, "role">): string {
	return session.role ? areaPath[session.role]() : paths.welcome();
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

/** `/welcome` with `?next=` carried (only when it is not "/"). */
export function welcomePath(next?: unknown): string {
	const n = cleanNext(next);
	return n === "/"
		? paths.welcome()
		: `${paths.welcome()}?next=${encodeURIComponent(n)}`;
}

/** True when `path` is inside an area that belongs to a role other than `role`. */
function isOtherRoleArea(path: string, role: Role): boolean {
	const pathname = path.split(/[?#]/)[0];
	return (Object.keys(areaPath) as Role[]).some((r) => {
		if (r === role) return false;
		const area = areaPath[r]();
		return pathname === area || pathname.startsWith(`${area}/`);
	});
}

/** Where to go once `session` is signed in. Never returns an auth page or the other role's area. */
export function postSignInPath(
	session: Pick<Session, "role">,
	next?: unknown,
): string {
	const n = cleanNext(next);
	if (!session.role) return welcomePath(n);
	if (n !== "/" && !isOtherRoleArea(n, session.role)) return n;
	return homePathFor(session);
}
