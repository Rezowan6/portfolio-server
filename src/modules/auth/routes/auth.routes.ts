import { Router } from "express";

import { validate } from "@/middlewares/validate.middleware";

import { authController } from "../controllers/auth.controller";
import {
	changePasswordSchema,
	forgotPasswordSchema,
	loginSchema,
	refreshTokenSchema,
	registerSchema,
	resetPasswordSchema,
	updateProfileSchema,
} from "../validations/auth.validation";
import { passwordResetRateLimiter } from "@/middlewares/rateLimit.middleware";

const router = Router();

router.post("/register", validate(registerSchema), authController.register);

router.post("/login", validate(loginSchema), authController.login);
router.post("/logout", auth, authController.logout);
router.post("/logout-all", auth, authController.logoutAll);
router.post(
	"/refresh-token",
	validate(refreshTokenSchema),
	authController.refreshToken,
);

router.get("/me", auth, validate(updateProfileSchema), authController.updateMe);
router.get("/:id", authController.get);

router.patch(
	"/change-password",
	auth,
	validate(changePasswordSchema),
	authController.changePassword,
);

router.patch(
	"/forgot-password",
	passwordResetRateLimiter,
	validate(forgotPasswordSchema),
	authController.forgotPassword,
);

router.patch(
	"/reset-password",
	passwordResetRateLimiter,
	validate(resetPasswordSchema),
	authController.resetPassword,
);

router.get("/sessions/:id", auth, authController.resetPassword);

export default router;
