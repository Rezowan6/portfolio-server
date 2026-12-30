export interface IEmailService {
	sendWelcomeEmail(email: string): Promise<void>;
}
