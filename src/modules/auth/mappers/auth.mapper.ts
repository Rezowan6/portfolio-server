import type { TUser } from "@/database/schema";

export type PublicUser = Omit<TUser, "passwordHash">;

export const toPublicUser = (user: TUser): PublicUser => {
	const { passwordHash: _passwordHash, ...publicUser } = user;

	return publicUser;
};
