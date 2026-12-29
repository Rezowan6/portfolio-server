import type { Response } from "express";

import {
	sendCreatedResponse as sendCreated,
	sendResponse as send,
	type SendResponseOptions,
} from "@/utils/sendResponse";

export abstract class BaseController {
	protected sendResponse<T>(
		res: Response,
		options: SendResponseOptions<T>,
	) {
		return send(res, options);
	}

	protected sendCreatedResponse<T>(
		res: Response,
		options: Omit<SendResponseOptions<T>, "statusCode">,
	) {
		return sendCreated(res, options);
	}
}
