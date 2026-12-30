import { BaseService } from "@/core";
import { AppError } from "@/utils/AppError";
import { createTokenPair, hashToken } from "@/utils/jwt";
import { comparePassword, hashPassword } from "@/utils/password";
import { generateUUID } from "@/utils/uuid";
import { type PublicUser, toPublicUser } from "../mappers/auth.mapper";
import {
	type AuthRepository,
	defaultAuthRepository,
} from "../repositories/auth.repository";
import {
	defaultSessionRepository,
	type SessionRepository,
} from "../repositories/session.repository";
import type { LoginInput, RegisterInput } from "../validations/auth.validation";

type AuthServiceDependencies = {
	authRepository: AuthRepository;
	sessionRepository: SessionRepository;
};

export class AuthService extends BaseService<AuthServiceDependencies> {
	constructor(
		dependencies: AuthServiceDependencies = {
			authRepository: defaultAuthRepository,
			sessionRepository: defaultSessionRepository,
		},
	) {
		super(dependencies);
	}

	async register(input: RegisterInput): Promise<PublicUser> {
		const { authRepository } = this.dependencies;

		const existingUser = await authRepository.findByEmail(input.email);

		if (existingUser) {
			throw AppError.conflict("An account with this email already exists");
		}

		const passwordHash = await hashPassword(input.password);

		const createdUser = await authRepository.createUser({
			...input,
			passwordHash,
		});

		if (!createdUser) {
			throw AppError.internal("Failed to create user");
		}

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

	async get(userId: string): Promise<PublicUser> {
		const user = await this.dependencies.authRepository.findById(userId);

		if (!user) {
			throw AppError.notFound("User not found");
		}

		return toPublicUser(user);
	}
}

export const authService = new AuthService();
