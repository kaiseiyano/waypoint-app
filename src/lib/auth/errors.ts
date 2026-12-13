export type AuthErrorCode =
	| "not_signed_in"
	| "role_already_chosen"
	| "invalid_role"
	| "sign_in_failed"
	| "unknown";

/** Thrown by any AuthClient implementation. `message` is plain language, shown to users as is. */
export class AuthError extends Error {
	readonly code: AuthErrorCode;

	constructor(
		code: AuthErrorCode,
		message: string,
		options?: { cause?: unknown },
	) {
		super(message, options);
		this.name = "AuthError";
		this.code = code;
	}
}

export function isAuthError(e: unknown): e is AuthError {
	return e instanceof AuthError;
}
