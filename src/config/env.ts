import "dotenv/config";
import { z } from "zod";

const booleanEnv = z
	.enum(["true", "false"])
	.default("false")
	.transform((value) => value === "true");

const envSchema = z.object({
	NODE_ENV: z
		.enum(["development", "production", "test"])
		.default("development"),

	PORT: z.coerce.number().int().min(1).max(65535).default(5000),

	API_PREFIX: z.string().default("/api/v1"),

	DATABASE_URL: z.string().min(1),
	DATABASE_SSL: booleanEnv,

	DATABASE_SSL_REJECT_UNAUTHORIZED: z
		.enum(["true", "false"])
		.default("true")
		.transform((value) => value === "true"),

	DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),

	CORS_ORIGINS: z
		.string()
		.default("http://localhost:5173")
		.transform((value) =>
			value
				.split(",")
				.map((origin) => origin.trim())
				.filter(Boolean),
		),

	JWT_ACCESS_SECRET: z.string().min(32),
	JWT_REFRESH_SECRET: z.string().min(32),
	JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
	JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
	JWT_ISSUER: z.string().min(1),
	JWT_AUDIENCE: z.string().min(1),

	BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

	LOG_LEVEL: z
		.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
		.default("debug"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
	const errors = parsedEnv.error.issues
		.map((issue) => `${issue.path.join(".")}: ${issue.message}`)
		.join("\n");

	throw new Error(`Invalid environment variables:\n${errors}`);
}

export const env = parsedEnv.data;
export type Env = typeof env;
