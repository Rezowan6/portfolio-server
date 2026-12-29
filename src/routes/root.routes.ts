import { Router } from "express";

import { env } from "../config/env";
import { sendResponse } from "../utils/sendResponse";

const router = Router();

router.get("/", (_req, res) => {
	return sendResponse(res, {
		message: "Rezowan Portfolio API is running.",
		data: {
			environment: env.NODE_ENV,
		},
	});
});

export default router;
