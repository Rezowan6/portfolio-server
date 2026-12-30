import type { Request, Response } from "express";
import { getRefreshTokenCookieOptions } from "@/config/cookie.config";
import { BaseController } from "@/core";
import { getIdParam } from "@/utils/getIdParam";
import { getRequestMetadata } from "@/utils/request-metadata";
import { authService } from "../services/auth.service";

class AuthController extends BaseController {
	register = async (req: Request, res: Response) => {
		const user = await authService.register(req.body);

		return this.sendCreatedResponse(res, {
			message: "User registered successfully",
			data: { user },
		});
	};

	login = async (req: Request, res: Response) => {
		const result = await authService.login(req.body, {
			...getRequestMetadata(req),
		});

		const { refreshToken, ...tokens } = result.tokens;

		res.cookie(
			"refreshToken",
			refreshToken,
			getRefreshTokenCookieOptions(result.session.expiresAt),
		);

		return this.sendResponse(res, {
			message: "Login successful",
			data: {
				user: result.user,
				tokens,
				session: result.session,
			},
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
