import type { TUser } from "@/database/schema";

export type PublicUser = Omit<
	TUser,
	"passwordHash" | "passwordResetTokenHash" | "passwordResetTokenExpiresAt"
>;

export const toPublicUser = (user: TUser): PublicUser => {
	const {
		passwordHash: _passwordHash,
		passwordResetTokenHash: _passwordResetTokenHash,
		passwordResetTokenExpiresAt: _passwordResetTokenExpiresAt,
		...publicUser
	} = user;

	return publicUser;
};
