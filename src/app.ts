import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { env } from "./config/env";
import { logger } from "./config/logger";
import { errorHandler } from "./middlewares/error.middleware";
import { AppError } from "./utils/AppError";
import { sendResponse } from "./utils/sendResponse";

export const app = express();

app.disable("x-powered-by");

app.use(pinoHttp({ logger }));

app.use(helmet());

app.use(
	cors({
		origin: env.CORS_ORIGINS,
		credentials: true,
		optionsSuccessStatus: 200,
	}),
);

app.use(compression());

app.use(express.json({ limit: "1mb" }));

app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());

app.use(
	rateLimit({
		windowMs: 15 * 60 * 1000,
		limit: 100,
		standardHeaders: "draft-8",
		legacyHeaders: false,
		handler: (_req, _res, next) => {
			next(
				AppError.tooManyRequests("Too many requests. Please try again later."),
			);
		},
	}),
);

app.get("/", (_req, res) => {
	return sendResponse(res, {
		message: "Rezowan Portfolio API is running.",
		data: {
			environment: env.NODE_ENV,
		},
	});
});

app.get("/health", (_req, res) => {
	return sendResponse(res, {
		message: "Server is healthy.",
	});
});

// Module routers will be registered here later.

// Keep the not-found handler before the centralized error handler.
app.use((_req, _res, next) => {
	next(AppError.notFound("Route not found."));
});

app.use(errorHandler);
