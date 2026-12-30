import { BaseService } from "@/core";
import { AppError } from "@/utils/AppError";
import {
	createTokenPair,
	hashToken,
	tokensMatch,
	verifyRefreshToken,
} from "@/utils/jwt";
import { comparePassword, hashPassword } from "@/utils/password";
import { generateUUID } from "@/utils/uuid";
import type { IEmailService } from "../interfaces/email-service.interface";
import { type PublicUser, toPublicUser } from "../mappers/auth.mapper";
import type { AuthRepository } from "../repositories/auth.repository";
import type { SessionRepository } from "../repositories/session.repository";
import type {
	ChangePasswordInput,
	ForgotPasswordInput,
	LoginInput,
	RegisterInput,
	ResetPasswordInput,
	UpdateProfileInput,
} from "../validations/auth.validation";

const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes

export type AuthServiceDependencies = {
	authRepository: AuthRepository;
	sessionRepository: SessionRepository;
	emailService: IEmailService;
};

export class AuthService extends BaseService<AuthServiceDependencies> {
	constructor(dependencies: AuthServiceDependencies) {
		super(dependencies);
	}

	private readRefreshToken(refreshToken: string): {
		userId: string;
		sessionId: string;
	} {
		try {
			const payload = verifyRefreshToken(refreshToken);

			if (!payload.sub || !payload.jti) {
				throw new Error("Invalid refresh token payload");
			}

			return {
				userId: payload.sub,
				sessionId: payload.jti,
			};
		} catch {
			throw AppError.unauthorized("Invalid or expired refresh token");
		}
	}

	async register(input: RegisterInput): Promise<PublicUser> {
		const { authRepository, emailService } = this.dependencies;

		const { name, email, password } = input;

		const existingUser = await authRepository.findByEmail(email);

		if (existingUser) {
			throw AppError.conflict("An account with this email already exists");
		}

		const passwordHash = await hashPassword(password);

		const createdUser = await authRepository.createUser({
			name,
			email,
			passwordHash,
			role: input.role ?? "editor",
		});

		if (!createdUser) {
			throw AppError.internal("Failed to create user");
		}

		await emailService.sendWelcomeEmail(createdUser.email);

		return toPublicUser(createdUser);
	}

	async login(
		input: LoginInput,
		metadata: {
			userAgent: string | null;
			ipAddress: string | null;
		},
	) {
		const { authRepository, sessionRepository } = this.dependencies;

		const user = await authRepository.findByEmail(input.email);

		if (!user) {
			throw AppError.unauthorized("Invalid email or password");
		}

		const isPasswordValid = await comparePassword(
			input.password,
			user.passwordHash,
		);

		if (!isPasswordValid) {
			throw AppError.unauthorized("Invalid email or password");
		}

		if (user.status !== "active") {
			throw AppError.forbidden("Your account has been suspended");
		}

		const sessionId = generateUUID();

		const tokens = createTokenPair(
			{
				sub: user.id,
				role: user.role,
			},
			sessionId,
		);

		const session = await sessionRepository.createSession({
			id: sessionId,
			userId: user.id,
			refreshTokenHash: hashToken(tokens.refreshToken),
			userAgent: metadata.userAgent,
			ipAddress: metadata.ipAddress,
			expiresAt: tokens.refreshExpiresAt,
		});

		if (!session) {
			throw AppError.internal("Failed to create authentication session");
		}

		return {
			user: toPublicUser(user),
			tokens: {
				accessToken: tokens.accessToken,
				refreshToken: tokens.refreshToken,
				tokenType: "Bearer",
				accessTokenExpiresIn: tokens.accessTokenExpiresIn,
			},
			session: {
				id: session.id,
				expiresAt: session.expiresAt,
			},
		};
	}

	async getMe(userId: string): Promise<PublicUser> {
		const user = await this.dependencies.authRepository.findById(userId);

		if (!user) {
			throw AppError.notFound("User not found");
		}

		return toPublicUser(user);
	}

	async refreshToken(refreshToken: string) {
		const { authRepository, sessionRepository } = this.dependencies;
		const input = this.readRefreshToken(refreshToken);
		const session = await sessionRepository.findById(input.sessionId);

		if (
			!session ||
			session.userId !== input.userId ||
			session.revokedAt !== null ||
			session.expiresAt <= new Date() ||
			!tokensMatch(session.refreshTokenHash, refreshToken)
		) {
			throw AppError.unauthorized("Invalid or expired refresh token");
		}

		const user = await authRepository.findById(session.userId);

		if (!user) {
			throw AppError.unauthorized("Invalid or expired refresh token");
		}

		if (user.status !== "active") {
			throw AppError.forbidden("Your account has been suspended");
		}

		const tokens = createTokenPair(
			{
				sub: user.id,
				role: user.role,
			},
			session.id,
		);

		const rotated = await sessionRepository.rotateRefreshToken({
			sessionId: session.id,
			userId: user.id,
			currentRefreshTokenHash: session.refreshTokenHash,
			nextRefreshTokenHash: hashToken(tokens.refreshToken),
			expiresAt: tokens.refreshExpiresAt,
			lastUsedAt: new Date(),
		});

		if (!rotated) {
			throw AppError.unauthorized("Invalid or expired refresh token");
		}

		return {
			tokens: {
				accessToken: tokens.accessToken,
				refreshToken: tokens.refreshToken,
				tokenType: "Bearer",
				accessTokenExpiresIn: tokens.accessTokenExpiresIn,
			},
			session: {
				id: session.id,
				expiresAt: tokens.refreshExpiresAt,
			},
		};
	}

	async logout(refreshToken?: string) {
		const { sessionRepository } = this.dependencies;

		if (!refreshToken) {
			throw AppError.badRequest("Refresh token is required");
		}

		const input = this.readRefreshToken(refreshToken);

		const session = await sessionRepository.findById(input.sessionId);

		if (!session || session.userId !== input.userId) {
			throw AppError.unauthorized("Invalid or expired refresh token");
		}

		await sessionRepository.revokeByIdAndUserIdAndTokenHash(
			session.id,
			session.userId,
			hashToken(refreshToken),
			new Date(),
		);
	}

	async logoutAllSessions(userId: string) {
		const { sessionRepository } = this.dependencies;

		await sessionRepository.revokeAllByUserId(userId, new Date());
	}

	async updateMe(
		userId: string,
		input: UpdateProfileInput,
	): Promise<PublicUser> {
		const { authRepository } = this.dependencies;
		const user = await authRepository.findById(userId);

		if (!user) {
			throw AppError.notFound("User not found");
		}

		const updatedUser = await authRepository.updateProfileById(userId, input);

		if (!updatedUser) {
			throw AppError.internal("Failed to update user profile");
		}
		return toPublicUser(updatedUser);
	}

	async changePassword(
		userId: string,
		currentSessionId: string,
		input: ChangePasswordInput,
	) {
		const { authRepository, sessionRepository } = this.dependencies;

		const user = await authRepository.findById(userId);

		if (!user) {
			throw AppError.unauthorized("Current password is incorrect");
		}

		const currentPasswordMatches = await comparePassword(
			input.currentPassword,
			user.passwordHash,
		);

		if (!currentPasswordMatches) {
			throw AppError.unauthorized("Current password is incorrect");
		}

		const newPasswordMatchesCurrent = await comparePassword(
			input.newPassword,
			user.passwordHash,
		);

		if (newPasswordMatchesCurrent) {
			throw AppError.badRequest(
				"New password must be different from the current password",
			);
		}

		const newPasswordHash = await hashPassword(input.newPassword);

		await authRepository.withTransaction(async (tx) => {
			const updatedUser = await authRepository.updatePasswordById(
				userId,
				newPasswordHash,
				tx,
			);

			if (!updatedUser) {
				throw AppError.internal("Failed to update password");
			}

			await sessionRepository.revokeOtherSessionsByUserId(
				userId,
				currentSessionId,
				new Date(),
				tx,
			);
		});
	}

	async forgotPassword(input: ForgotPasswordInput) {
		const { authRepository, emailService } = this.dependencies;

		const user = await authRepository.findByEmailAndStatus(
			input.email,
			"active",
		);

		if (!user) {
			throw AppError.notFound("User not found");
		}

		const resetToken = generateUUID();
		const resetTokenHash = hashToken(resetToken);
		const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

		await authRepository.savePasswordResetToken(
			user.id,
			resetTokenHash,
			expiresAt,
		);

		await emailService.sendPasswordResetEmail(user.email, resetToken);
	}

	async resetPassword(input: ResetPasswordInput) {
		const { authRepository, sessionRepository } = this.dependencies;

		const tokenHash = hashToken(input.resetToken);
		const passwordHash = await hashPassword(input.newPassword);
		const now = new Date();

		await authRepository.withTransaction(async (tx) => {
			const updatedUser = await authRepository.consumePasswordResetToken(
				tokenHash,
				passwordHash,
				now,
				tx,
			);

			if (!updatedUser) {
				throw AppError.badRequest("Invalid or expired password reset token");
			}

			await sessionRepository.revokeAllByUserId(updatedUser.id, now, tx);
		});
	}

	async listSessions(userId: string, currentSessionId: string) {
		const sessions =
			await this.dependencies.sessionRepository.findActiveByUserId(
				userId,
				new Date(),
			);

		return sessions.map((session) => ({
			id: session.id,
			userAgent: session.userAgent,
			ipAddress: session.ipAddress,
			createdAt: session.createdAt,
			lastUsedAt: session.lastUsedAt,
			expiresAt: session.expiresAt,
			isCurrent: session.id === currentSessionId,
		}));
	}

	async revokeSession(userId: string, sessionId: string) {
		const revoked =
			await this.dependencies.sessionRepository.revokeByIdAndUserId(
				sessionId,
				userId,
				new Date(),
			);

		if (!revoked) {
			throw AppError.notFound("Active session not found");
		}
	}
}
