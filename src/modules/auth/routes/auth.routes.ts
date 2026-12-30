import { Router } from "express";

import { auth } from "@/middlewares/auth.middleware";
import { passwordResetRateLimiter } from "@/middlewares/rateLimit.middleware";
import { validate } from "@/middlewares/validate.middleware";

import { authController } from "../controllers/auth.controller";

import {
	changePasswordSchema,
	forgotPasswordSchema,
	loginSchema,
	registerSchema,
	resetPasswordSchema,
	updateProfileSchema,
} from "../validations/auth.validation";

const router = Router();

// Public routes
router.post("/register", validate(registerSchema), authController.register);

router.post("/login", validate(loginSchema), authController.login);

router.post("/refresh-token", authController.refreshToken);

router.post(
	"/forgot-password",
	passwordResetRateLimiter,
	validate(forgotPasswordSchema),
	authController.forgotPassword,
);

router.post(
	"/reset-password",
	passwordResetRateLimiter,
	validate(resetPasswordSchema),
	authController.resetPassword,
);

// Protected routes
router.post("/logout", auth, authController.logout);

router.post("/logout-all", auth, authController.logoutAll);

router.get("/me", auth, authController.getMe);

router.patch(
	"/me",
	auth,
	validate(updateProfileSchema),
	authController.updateMe,
);

router.patch(
	"/change-password",
	auth,
	validate(changePasswordSchema),
	authController.changePassword,
);

router.get("/sessions", auth, authController.listSessions);

router.delete("/sessions/:id", auth, authController.revokeSession);

export default router;
