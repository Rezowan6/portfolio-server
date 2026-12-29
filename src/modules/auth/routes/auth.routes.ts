import { Router } from "express";

import { validateRequest } from "@/middlewares/validate.middleware";

import { authController } from "../controllers/auth.controller";
import { registerSchema } from "../validations/auth.validation";

const router = Router();

router.post(
	"/register",
	validateRequest(registerSchema),
	authController.register,
);

router.get("/:id", authController.get);

export default router;
