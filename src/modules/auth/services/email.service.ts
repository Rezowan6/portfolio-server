import type { Exact } from "@/core/types/exact-type";
import type { IEmailService } from "../interfaces/email-service.interface";

export class EmailService implements IEmailService {
	async sendWelcomeEmail(email: string): Promise<void> {
		// Implement the logic to send a welcome email here
		console.log(`Sending welcome email to ${email}`);
	}

	async sendPasswordResetEmail(
		email: string,
		resetToken: string,
	): Promise<void> {
		// Implement the logic to send a password reset email here
		console.log(
			`Sending password reset email to ${email} with token ${resetToken}`,
		);
	}
}
// ? Exact type check to ensure EmailService implements IEmailService
export const emailServiceCheck: Exact<IEmailService, EmailService> =
	new EmailService();
