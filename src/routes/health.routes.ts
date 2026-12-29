import { Router } from "express";
import { pool } from "../config/db";
import { logger } from "../config/logger";
import { sendResponse } from "../utils/sendResponse";

const router = Router();

// Application liveness check.
router.get("/health", (_req, res) => {
	return sendResponse(res, {
		message: "Server is healthy.",
	});
});

// Database readiness check.
router.get("/health/db", async (_req, res) => {
	try {
		await pool.query("SELECT 1");

		return sendResponse(res, {
			message: "Database connection is healthy.",
			data: {
				database: "connected",
			},
		});
	} catch (error) {
		logger.error({ err: error }, "Database health check failed");

		return res.status(503).json({
			success: false,
			message: "Database is unavailable.",
			data: {
				database: "disconnected",
			},
		});
	}
});

export default router;
