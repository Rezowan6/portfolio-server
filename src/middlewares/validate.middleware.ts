import type { RequestHandler } from "express";
import type { ZodType } from "zod";

type RequestTarget = "body" | "query" | "params";

export const validateRequest = (
	schema: ZodType,
	target: RequestTarget = "body",
): RequestHandler => {
	return async (req, res, next) => {
		const result = await schema.safeParseAsync(req[target]);

		if (!result.success) {
			return next(result.error);
		}

		res.locals.validated = {
			...res.locals.validated,
			[target]: result.data,
		};

		next();
	};
};
