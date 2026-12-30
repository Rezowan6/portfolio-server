import { defaultAuthRepository } from "./repositories/auth.repository";
import { defaultSessionRepository } from "./repositories/session.repository";
import { AuthService } from "./services/auth.service";

export const authService = new AuthService({
	authRepository: defaultAuthRepository,
	sessionRepository: defaultSessionRepository,
});
