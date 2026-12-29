import { createHash, randomUUID } from "node:crypto";

import bcrypt from "bcryptjs";
import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";

import { env } from "@/config/env";
import { authRepository } from "@/modules/auth/repositories/auth.repository";
import type {
	LoginInput,
	RegisterInput,
} from "@/modules/auth/validations/auth.validation";
import { AppError } from "@/utils/AppError";

type SessionMetadata = {
	userAgent?: string;
	ipAddress?: string;
};

type AuthUser = {
	id: string;
	name: string;
	email: string;
	role: "admin" | "editor";
};

const hashToken = (token: string) =>
	createHash("sha256").update(token).digest("hex");

const createTokenPair = (user: AuthUser) => {
	const accessToken = jwt.sign(
		{
			sub: user.id,
			role: user.role,
			type: "access",
		},
		env.JWT_ACCESS_SECRET,
		{
			expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"],
		},
	);

	const refreshToken = jwt.sign(
		{
			sub: user.id,
			type: "refresh",
			jti: randomUUID(),
		},
		env.JWT_REFRESH_SECRET,
		{
			expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"],
		},
	);

	const decoded = jwt.decode(refreshToken);

	if (
		!decoded ||
		typeof decoded === "string" ||
		typeof decoded.exp !== "number"
	) {
		throw AppError.internal("Failed to generate refresh token.");
	}

	return {
		accessToken,
		refreshToken,
		refreshTokenHash: hashToken(refreshToken),
		expiresAt: new Date(decoded.exp * 1000),
	};
};

const createSessionData = (
	tokenPair: ReturnType<typeof createTokenPair>,
	metadata: SessionMetadata,
) => ({
	refreshTokenHash: tokenPair.refreshTokenHash,
	expiresAt: tokenPair.expiresAt,
	...(metadata.userAgent ? { userAgent: metadata.userAgent } : {}),
	...(metadata.ipAddress ? { ipAddress: metadata.ipAddress } : {}),
});

const toPublicUser = (user: {
	id: string;
	name: string;
	email: string;
	role: "admin" | "editor";
}) => ({
	id: user.id,
	name: user.name,
	email: user.email,
	role: user.role,
});

const verifyRefreshToken = (token: string): JwtPayload => {
	try {
		const payload = jwt.verify(token, env.JWT_REFRESH_SECRET);

		if (
			typeof payload === "string" ||
			!payload.sub ||
			payload.type !== "refresh"
		) {
			throw AppError.unauthorized("Invalid refresh token.");
		}

		return payload;
	} catch {
		throw AppError.unauthorized("Invalid or expired refresh token.");
	}
};

const isUniqueViolation = (error: unknown): boolean =>
	typeof error === "object" &&
	error !== null &&
	"code" in error &&
	error.code === "23505";

export const authService = {
	async register(input: RegisterInput, metadata: SessionMetadata = {}) {
		const passwordHash = await bcrypt.hash(
			input.password,
			env.BCRYPT_SALT_ROUNDS,
		);

		// Generate tokens before the transaction.
		// User and session are then created atomically.
		const temporaryUser = {
			id: randomUUID(),
			name: input.name,
			email: input.email,
			role: "admin" as const,
		};

		const tokenPair = createTokenPair(temporaryUser);

		try {
			const user = await authRepository.createUserWithSession(
				{
					name: input.name,
					email: input.email,
					passwordHash,
				},
				createSessionData(tokenPair, metadata),
			);

			return {
				user: toPublicUser(user),
				accessToken: tokenPair.accessToken,
				refreshToken: tokenPair.refreshToken,
			};
		} catch (error) {
			if (isUniqueViolation(error)) {
				throw AppError.conflict("An account with this email already exists.");
			}

			throw error;
		}
	},

	async login(input: LoginInput, metadata: SessionMetadata = {}) {
		const user = await authRepository.findUserByEmail(input.email);

		if (!user) {
			throw AppError.unauthorized("Invalid email or password.");
		}

		const passwordMatches = await bcrypt.compare(
			input.password,
			user.passwordHash,
		);

		if (!passwordMatches) {
			throw AppError.unauthorized("Invalid email or password.");
		}

		if (user.status !== "active") {
			throw AppError.forbidden("Your account is suspended.");
		}

		const publicUser = toPublicUser(user);
		const tokenPair = createTokenPair(publicUser);

		await authRepository.createSession(
			user.id,
			createSessionData(tokenPair, metadata),
		);

		return {
			user: publicUser,
			accessToken: tokenPair.accessToken,
			refreshToken: tokenPair.refreshToken,
		};
	},

	async refresh(refreshToken: string, metadata: SessionMetadata = {}) {
		const payload = verifyRefreshToken(refreshToken);
		const oldTokenHash = hashToken(refreshToken);

		const record = await authRepository.findActiveSessionByHash(oldTokenHash);

		if (
			!record ||
			record.user.id !== payload.sub ||
			record.user.status !== "active"
		) {
			throw AppError.unauthorized("Session is invalid or expired.");
		}

		const publicUser = toPublicUser(record.user);
		const tokenPair = createTokenPair(publicUser);

		const rotated = await authRepository.rotateSession(
			oldTokenHash,
			createSessionData(tokenPair, metadata),
		);

		if (!rotated) {
			throw AppError.unauthorized(
				"Refresh token has already been used or revoked.",
			);
		}

		return {
			user: publicUser,
			accessToken: tokenPair.accessToken,
			refreshToken: tokenPair.refreshToken,
		};
	},

	async logout(refreshToken: string) {
		await authRepository.revokeSession(hashToken(refreshToken));

		return {
			message: "Logged out successfully.",
		};
	},
};
