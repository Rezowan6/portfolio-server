import { z } from "zod";
import { userRoleEnum } from "@/database/schema";
import { emailSchema, passwordSchema } from "@/validations/common.schema";

const currentPasswordSchema = z
	.string()
	.min(1)
	.max(72)
	.refine((value) => new TextEncoder().encode(value).length <= 72, {
		message: " Password must not exceed 72 bytes",
	});

export const registerSchema = z
	.object({
		name: z.string().trim().min(2).max(100),
		email: emailSchema,
		password: passwordSchema,
		role: z.enum(userRoleEnum.enumValues).optional(),
	})
	.strict();

export const loginSchema = z
	.object({
		email: emailSchema,
		password: z.string().min(1).max(72),
	})
	.strict();

export const refreshTokenSchema = z
	.object({
		refreshToken: z.string().min(1),
	})
	.strict();

export const updateProfileSchema = z
	.object({
		name: z.string().trim().min(2).max(100).optional(),
		avatarUrl: z.string().url().optional(),
	})
	.strict()
	.refine((data) => Object.keys(data).length > 0, {
		message: "At least one field must be provided",
	});

export const changePasswordSchema = z
	.object({
		currentPassword: currentPasswordSchema,
		newPassword: passwordSchema,
	})
	.strict();

export const forgotPasswordSchema = z
	.object({
		email: emailSchema,
	})
	.strict();

export const resetPasswordSchema = z
	.object({
		resetToken: z.string().min(1),
		newPassword: passwordSchema,
	})
	.strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
