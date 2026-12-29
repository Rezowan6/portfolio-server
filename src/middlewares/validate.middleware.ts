import type { RequestHandler } from "express";
import type { ZodType } from "zod";

type RequestTarget = "body" | "query" | "params";

export const validateRequest = (
	schema: ZodType,
	target: RequestTarget = "body",
): RequestHandler => {
	return async (req, _res, next) => {
		const result = await schema.safeParseAsync(req[target]);

		if (!result.success) {
			return next(result.error);
		}

		req[target] = result.data;

		next();
	};
};
