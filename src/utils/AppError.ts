export class AppError extends Error {
	public readonly statusCode: number;
	public readonly isOperational: boolean;

	constructor(statusCode: number, message: string, isOperational = true) {
		super(message);

		this.name = "AppError";
		this.statusCode = statusCode;
		this.isOperational = isOperational;

		Object.setPrototypeOf(this, new.target.prototype);
		Error.captureStackTrace?.(this, this.constructor);
	}

	static badRequest(message: string) {
		return new AppError(400, message);
	}

	static unauthorized(message = "Authentication required") {
		return new AppError(401, message);
	}

	static forbidden(message = "You do not have permission") {
		return new AppError(403, message);
	}

	static notFound(message = "Resource not found") {
		return new AppError(404, message);
	}

	static conflict(message: string) {
		return new AppError(409, message);
	}

	static unprocessable(message: string) {
		return new AppError(422, message);
	}

	static tooManyRequests(message = "Too many requests") {
		return new AppError(429, message);
	}

	static internal(message = "Internal server error") {
		return new AppError(500, message, false);
	}

	static serviceUnavailable(message = "Service temporarily unavailable") {
		return new AppError(503, message);
	}
}
