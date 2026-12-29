import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { env } from "./config/env";
import { logger } from "./config/logger";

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
		message: {
			success: false,
			message: "Too many requests. Please try again later.",
		},
	}),
);

app.get("/", (_req, res) => {
	res.status(200).json({
		success: true,
		message: "Rezowan Portfolio API is running.",
		environment: env.NODE_ENV,
	});
});

app.get("/health", (_req, res) => {
	res.status(200).json({
		success: true,
		message: "Server is healthy.",
	});
});

// Module routers will be registered here later.

app.use((_req, res) => {
	res.status(404).json({
		success: false,
		message: "Route not found.",
	});
});
