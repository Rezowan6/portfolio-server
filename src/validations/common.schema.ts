import { z } from "zod";

export const idSchema = z.uuid();

export const emailSchema = z
	.string()
	.trim()
	.toLowerCase()
	.email("Invalid email address")
	.max(255);

export const passwordSchema = z
	.string()
	.min(8, "Password must be at least 8 characters")
	.refine(
		(value) => new TextEncoder().encode(value).length <= 72,
		"Password must not exceed 72 bytes",
	);

export const paginationSchema = z.object({
	page: z.coerce.number().int().min(1).default(1),
	limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const idParamSchema = z.object({
	id: idSchema,
});

export type PaginationInput = z.infer<typeof paginationSchema>;
