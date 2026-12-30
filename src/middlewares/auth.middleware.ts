import type { RequestHandler } from "express";
import { AppError } from "@/utils/AppError";
import { verifyAccessToken } from "@/utils/jwt";

export const auth: RequestHandler = (req, _res, next) => {
	const authorization = req.get("authorization");

	if (!authorization?.startsWith("Bearer ")) {
		return next(AppError.unauthorized());
	}

	const token = authorization.slice(7).trim();

	if (!token) {
		return next(AppError.unauthorized());
	}

	try {
		const payload = verifyAccessToken(token);

		if (!payload.sub || !payload.jti) {
			return next(AppError.unauthorized("Invalid access token"));
		}

		req.auth = {
			userId: payload.sub,
			sessionId: payload.jti,
			role: payload.role,
		};

		return next();
	} catch {
		return next(AppError.unauthorized("Invalid or expired access token"));
	}
};
