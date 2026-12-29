import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, {
	type ErrorRequestHandler,
	type NextFunction,
	type Request,
	type Response,
} from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { ZodError } from "zod";

import { env } from "./config/env";
import { logger } from "./config/logger";

class AppError extends Error {
	public readonly statusCode: number;
	public readonly isOperational: boolean;

	constructor(message: string, statusCode: number) {
		super(message);

		this.name = "AppError";
		this.statusCode = statusCode;
		this.isOperational = true;

		Error.captureStackTrace(this, this.constructor);
	}
}

type NormalizedError = Error & {
	status?: number;
	statusCode?: number;
	type?: string;
	code?: string;
	isOperational?: boolean;
};

const normalizeError = (error: unknown): {
	statusCode: number;
	message: string;
	validationErrors?: Array<{ path: string; message: string }>;
} => {
	if (error instanceof AppError) {
		return { statusCode: error.statusCode, message: error.message };
	}

	if (error instanceof ZodError) {
		return {
			statusCode: 400,
			message: "Request validation failed.",
			validationErrors: error.issues.map((issue) => ({
				path: issue.path.map(String).join("."),
				message: issue.message,
			})),
		};
	}

	if (error instanceof Error && error.name === "MulterError") {
		const multerError = error as NormalizedError;

		return {
			statusCode: multerError.code === "LIMIT_FILE_SIZE" ? 413 : 400,
			message:
				multerError.code === "LIMIT_FILE_SIZE"
					? "Uploaded file is too large."
					: "File upload failed.",
		};
	}

	if (
		error instanceof SyntaxError &&
		"status" in error &&
		(error as NormalizedError).status === 400 &&
		"type" in error &&
		(error as NormalizedError).type === "entity.parse.failed"
	) {
		return { statusCode: 400, message: "Invalid JSON request body." };
	}

	if (error instanceof Error && "code" in error) {
		const databaseError = error as NormalizedError;

		if (databaseError.code === "23505") {
			return {
				statusCode: 409,
				message: "A record with the provided value already exists.",
			};
		}

		if (databaseError.code === "23503") {
			return {
				statusCode: 409,
				message: "This operation conflicts with an existing record.",
			};
		}

		if (
			databaseError.code === "22P02" ||
			databaseError.code === "23502"
		) {
			return { statusCode: 400, message: "Invalid request data." };
		}
	}

	return {
		statusCode: 500,
		message: "An unexpected error occurred. Please try again later.",
	};
};

const errorHandler: ErrorRequestHandler = (
	error: unknown,
	req: Request,
	res: Response,
	next: NextFunction,
) => {
	if (res.headersSent) {
		next(error);
		return;
	}

	const normalizedError = normalizeError(error);
	const statusCode = normalizedError.statusCode;
	const requestId = req.id;

	if (statusCode >= 500) {
		logger.error(
			{ err: error, requestId, method: req.method, url: req.originalUrl },
			"Unhandled request error",
		);
	} else {
		logger.warn(
			{ err: error, requestId, method: req.method, url: req.originalUrl },
			"Request failed",
		);
	}

	res.status(statusCode).json({
		success: false,
		message: normalizedError.message,
		...(normalizedError.validationErrors
			? { errors: normalizedError.validationErrors }
			: {}),
		requestId,
	});
};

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
			next(new AppError("Too many requests. Please try again later.", 429));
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

// Keep the not-found handler before the centralized error handler.
app.use((_req, _res, next) => {
	next(new AppError("Route not found.", 404));
});

app.use(errorHandler);
