import type { Request } from "express";

export type RequestMetadata = {
	userAgent: string | null;
	ipAddress: string | null;
};

export const getRequestMetadata = (req: Request): RequestMetadata => ({
	userAgent: req.get("user-agent") ?? null,
	ipAddress: req.ip ?? null,
});
