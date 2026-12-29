import type { RequestHandler } from "express";

import { compressionMiddleware } from "./compression.middleware";
import { corsMiddleware } from "./cors.middleware";
import {
	cookieParserMiddleware,
	jsonParser,
	urlEncodedParser,
} from "./parser.middleware";
import { apiRateLimiter } from "./rateLimit.middleware";
import { requestLogger } from "./requestLogger.middleware";
import { securityMiddleware } from "./security.middleware";

export const globalMiddlewares: RequestHandler[] = [
	requestLogger,
	securityMiddleware,
	corsMiddleware,
	compressionMiddleware,
	jsonParser,
	urlEncodedParser,
	cookieParserMiddleware,
	apiRateLimiter,
];
