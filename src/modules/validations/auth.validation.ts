import { z } from "zod";

import { emailSchema, passwordSchema } from "@/validations/common.schema";

export const registerSchema = z
	.object({
		name: z.string().trim().min(2).max(100),
		email: emailSchema,
		password: passwordSchema,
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

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
