import type { Response } from "express";

export type SuccessResponse<T> = {
	success: true;
	message: string;
	data?: T;
};

export type SendResponseOptions<T> = {
	message: string;
	data?: T;
	statusCode?: number;
};

export const sendResponse = <T>(
	res: Response,
	{ message, data, statusCode = 200 }: SendResponseOptions<T>,
) => {
	const response: SuccessResponse<T> = {
		success: true,
		message,
		...(data !== undefined ? { data } : {}),
	};

	return res.status(statusCode).json(response);
};

export const sendCreatedResponse = <T>(
	res: Response,
	{ message, data }: Omit<SendResponseOptions<T>, "statusCode">,
) => {
	return sendResponse(res, {
		message,
		...(data !== undefined && { data }),
		statusCode: 201,
	});
};
