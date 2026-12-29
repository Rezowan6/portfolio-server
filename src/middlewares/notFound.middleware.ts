import type { RequestHandler } from "express";

import { AppError } from "../utils/AppError";

export const notFoundMiddleware: RequestHandler = (_req, _res, next) => {
	next(AppError.notFound("Route not found."));
};
