import type { RequestHandler } from "express";
import { AppError } from "@/utils/AppError";
import { verifyAccessToken } from "@/utils/jwt";

export const auth: RequestHandler = (req, _res, next) => {
	try {
		const authorization = req.get("authorization");

		if (!authorization?.startsWith("Bearer ")) {
			throw AppError.unauthorized();
		}

		const token = authorization.slice(7).trim();

		if (!token) {
			throw AppError.unauthorized();
		}

		const payload = verifyAccessToken(token);

		if (!payload.sub || !payload.jti) {
			throw AppError.unauthorized("Invalid access token");
		}

		req.auth = {
			userId: payload.sub,
			sessionId: payload.jti,
			role: payload.role,
		};

		next();
	} catch {
		next(AppError.unauthorized("Invalid or expired access token"));
	}
};
