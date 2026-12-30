import type { Request } from "express";
import { AppError } from "./AppError";

export const getAuthContext = (req: Request) => {
	if (!req.auth) {
		throw AppError.unauthorized();
	}

	return req.auth;
};
