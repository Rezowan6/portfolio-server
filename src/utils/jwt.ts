import { createHash, timingSafeEqual } from "node:crypto";
import jwt, {
	type JwtPayload,
	type Secret,
	type SignOptions,
} from "jsonwebtoken";
import type { StringValue } from "ms";

import { env } from "@/config/env";
import type { TUserRole } from "@/database/schema";

export type TokenPayload = {
	sub: string;
	role: TUserRole;
};

const accessSecret: Secret = env.JWT_ACCESS_SECRET;
const refreshSecret: Secret = env.JWT_REFRESH_SECRET;

const accessOptions: SignOptions = {
	algorithm: "HS256",
	expiresIn: env.JWT_ACCESS_EXPIRES_IN as StringValue, // e.g. "15m"
	issuer: env.JWT_ISSUER,
	audience: env.JWT_AUDIENCE,
};

const refreshOptions = (sessionId: string): SignOptions => ({
	algorithm: "HS256",
	expiresIn: env.JWT_REFRESH_EXPIRES_IN as StringValue, // e.g. "7d"
	jwtid: sessionId,
	issuer: env.JWT_ISSUER,
	audience: env.JWT_AUDIENCE,
});

export const createTokenPair = (payload: TokenPayload, sessionId: string) => {
	const accessToken = jwt.sign(payload, accessSecret, {
		...accessOptions,
		jwtid: sessionId,
	});
	const refreshToken = jwt.sign(
		payload,
		refreshSecret,
		refreshOptions(sessionId),
	);

	const decoded = jwt.decode(refreshToken);
	if (!decoded || typeof decoded === "string" || !decoded.exp) {
		throw new Error("Failed to determine refresh token expiration.");
	}

	return {
		accessToken,
		refreshToken,
		accessTokenExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
		refreshExpiresAt: new Date(decoded.exp * 1000),
	};
};

export const hashToken = (token: string): string =>
	createHash("sha256").update(token).digest("hex");

export const tokensMatch = (token: string, storedHash: string): boolean => {
	const actual = Buffer.from(hashToken(token), "hex");
	const expected = Buffer.from(storedHash, "hex");
	return actual.length === expected.length && timingSafeEqual(actual, expected);
};

const verify = (token: string, secret: Secret): TokenPayload & JwtPayload => {
	const decoded = jwt.verify(token, secret, {
		algorithms: ["HS256"],
		issuer: env.JWT_ISSUER,
		audience: env.JWT_AUDIENCE,
	});
	if (typeof decoded === "string" || !decoded.sub || !decoded.role) {
		throw new Error("Invalid token payload.");
	}
	return decoded as TokenPayload & JwtPayload;
};

export const verifyAccessToken = (token: string) => verify(token, accessSecret);
export const verifyRefreshToken = (token: string) =>
	verify(token, refreshSecret);
