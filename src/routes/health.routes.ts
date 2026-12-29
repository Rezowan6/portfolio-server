import { Router } from "express";

import { sendResponse } from "../utils/sendResponse";

const router = Router();

router.get("/health", (_req, res) => {
	return sendResponse(res, {
		message: "Server is healthy.",
	});
});

export default router;
