import type { Request, Response } from "express";
import {
	getClearRefreshTokenCookieOptions,
	getRefreshTokenCookieOptions,
} from "@/config/cookie.config";
import { BaseController } from "@/core";
import { getAuthContext } from "@/utils/getAuthContext";
import { getIdParam } from "@/utils/getIdParam";
import { getRequestMetadata } from "@/utils/request-metadata";
import { authService } from "../auth.module";

const clearRefreshCookie = (res: Response) => {
	res.clearCookie("refreshToken", getClearRefreshTokenCookieOptions());
};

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

	refreshToken = async (req: Request, res: Response) => {
		const result = await authService.refreshToken(req.cookies.refreshToken);

		const { refreshToken, ...tokens } = result.tokens;

		res.cookie(
			"refreshToken",
			refreshToken,
			getRefreshTokenCookieOptions(result.session.expiresAt),
		);

		return this.sendResponse(res, {
			message: "Token refreshed successfully",
			data: {
				tokens,
				session: result.session,
			},
		});
	};

	logout = async (req: Request, res: Response) => {
		const refreshToken = req.cookies?.refreshToken;

		await authService.logout(refreshToken);
		clearRefreshCookie(res);

		return this.sendResponse(res, {
			message: "Logged out successfully",
		});
	};

	logoutAll = async (req: Request, res: Response) => {
		const auth = getAuthContext(req);

		await authService.logoutAllSessions(auth.userId);

		clearRefreshCookie(res);

		return this.sendResponse(res, {
			message: "Logged out from all sessions",
		});
	};

	updateMe = async (req: Request, res: Response) => {
		const auth = getAuthContext(req);

		const user = await authService.updateMe(auth.userId, req.body);

		return this.sendResponse(res, {
			message: "Profile updated successfully",
			data: { user },
		});
	};

	changePassword = async (req: Request, res: Response) => {
		const auth = getAuthContext(req);

		await authService.changePassword(auth.userId, auth.sessionId, req.body);

		return this.sendResponse(res, {
			message: "Password changed successfully",
		});
	};

	forgotPassword = async (req: Request, res: Response) => {
		await authService.forgotPassword(req.body);

		return this.sendResponse(res, {
			message:
				"If an account exists for this email, password reset instructions have been sent.",
		});
	};

	resetPassword = async (req: Request, res: Response) => {
		await authService.resetPassword(req.body);

		clearRefreshCookie(res);

		return this.sendResponse(res, {
			message: "Password reset successfully",
		});
	};

	listSessions = async (req: Request, res: Response) => {
		const auth = getAuthContext(req);

		const sessions = await authService.listSessions(
			auth.userId,
			auth.sessionId,
		);

		return this.sendResponse(res, {
			message: "Sessions retrived successfully",
			data: { sessions },
		});
	};

	revokeSession = async (req: Request, res: Response) => {
		const auth = getAuthContext(req);
		const sessionId = getIdParam(req);

		await authService.revokeSession(auth.userId, sessionId);

		return this.sendResponse(res, {
			message: "Session revoked successfully",
		});
	};

	getMe = async (req: Request, res: Response) => {
		const auth = getAuthContext(req);

		const user = await authService.getMe(auth.userId);

		return this.sendResponse(res, {
			message: "User retrieved successfully",
			data: { user },
		});
	};
}

export const authController = new AuthController();
