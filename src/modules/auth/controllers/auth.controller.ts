import type { Request, Response } from "express";

import { BaseController } from "@/core";
import { getIdParam } from "@/utils/getIdParam";
import { authService } from "../services/auth.service";
import { registerSchema } from "../validations/auth.validation";

class AuthController extends BaseController {
	register = async (req: Request, res: Response) => {
		const input = registerSchema.parse(req.body);

		const user = await authService.register(input);

		return this.sendCreatedResponse(res, {
			message: "User registered successfully",
			data: { user },
		});
	};

	get = async (req: Request<{ id: string }>, res: Response) => {
		const user = await authService.get(getIdParam(req));

		return this.sendResponse(res, {
			message: "User retrieved successfully",
			data: { user },
		});
	};
}

export const authController = new AuthController();
