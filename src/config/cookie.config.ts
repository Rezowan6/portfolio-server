import type { CookieOptions } from "express";

import { env } from "./env";

export const getRefreshTokenCookieOptions = (
	expiresAt: Date,
): CookieOptions => ({
	httpOnly: true,
	secure: env.NODE_ENV === "production",
	sameSite: "strict",
	path: `${env.API_PREFIX}/auth`,
	expires: expiresAt,
});

export const getClearRefreshTokenCookieOptions = (): CookieOptions => ({
	httpOnly: true,
	secure: env.NODE_ENV === "production",
	sameSite: "strict",
	path: `${env.API_PREFIX}/auth`,
});
