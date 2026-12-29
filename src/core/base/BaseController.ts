import type { Response } from "express";

export abstract class BaseController {
	protected sendResponse<T>(
		res: Response,
		message: string,
		data?: T,
		statusCode = 200,
	) {
		return res.status(statusCode).json({
			success: true,
			message,
			...(data !== undefined ? { data } : {}),
		});
	}

	protected sendCreatedResponse<T>(res: Response, message: string, data?: T) {
		return this.sendResponse(res, message, data, 201);
	}
}
