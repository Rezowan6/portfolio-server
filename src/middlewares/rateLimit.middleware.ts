import rateLimit from "express-rate-limit";

import { AppError } from "../utils/AppError";

export const apiRateLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 100,
	standardHeaders: "draft-8",
	legacyHeaders: false,

	handler: (_req, _res, next) => {
		next(
			AppError.tooManyRequests("Too many requests. Please try again later."),
		);
	},
});

export const passwordResetRateLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 5,
	standardHeaders: "draft-8",
	legacyHeaders: false,

	handler: (_req, _res, next) => {
		next(
			AppError.tooManyRequests(
				"Too many password reset requests. Please try again later.",
			),
		);
	},
});
