import { Router } from "express";

import { validate } from "@/middlewares/validate.middleware";

import { authController } from "../controllers/auth.controller";
import { loginSchema, registerSchema } from "../validations/auth.validation";

const router = Router();

router.post("/register", validate(registerSchema), authController.register);

router.post("/login", validate(loginSchema), authController.login);

router.get("/:id", authController.get);

export default router;
