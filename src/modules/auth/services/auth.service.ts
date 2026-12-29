import { BaseService } from "@/core";
import { AppError } from "@/utils/AppError";
import { hashPassword } from "@/utils/password";
import { type PublicUser, toPublicUser } from "../mappers/auth.mapper";
import {
	type AuthRepository,
	defaultAuthRepository,
} from "../repositories/auth.repository";
import type { RegisterInput } from "../validations/auth.validation";

type AuthServiceDependencies = {
	authRepository: AuthRepository;
};

export class AuthService extends BaseService<AuthServiceDependencies> {
	constructor(authRepository: AuthRepository = defaultAuthRepository) {
		super({ authRepository });
	}

	async register(input: RegisterInput): Promise<PublicUser> {
		const { authRepository } = this.dependencies;

		const existingUser = await authRepository.findByEmail(input.email);

		if (existingUser) {
			throw AppError.conflict("An account with this email already exists");
		}

		const passwordHash = await hashPassword(input.password);

		const createdUser = await authRepository.createUser({
			name: input.name,
			email: input.email,
			passwordHash,
		});

		if (!createdUser) {
			throw AppError.internal("Failed to create user");
		}

		return toPublicUser(createdUser);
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
