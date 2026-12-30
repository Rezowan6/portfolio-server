import type { TUserRole } from "@/database/schema";

declare global {
	namespace Express {
		interface Request {
			auth?: {
				userId: string;
				sessionId: string;
				role: TUserRole;
			};
		}
	}
}
