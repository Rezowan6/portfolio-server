export interface IEmailService {
	sendWelcomeEmail(email: string): Promise<void>;
	sendPasswordResetEmail(email: string, resetToken: string): Promise<void>;
}
