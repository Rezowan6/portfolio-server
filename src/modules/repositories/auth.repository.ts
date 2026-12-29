import { and, eq, gt, isNull } from "drizzle-orm";

import { db } from "@/config/db";
import { sessions } from "@/database/schema/auth/sessions.schema";
import { users } from "@/database/schema/auth/users.schema";

type NewUser = Pick<
	typeof users.$inferInsert,
	"name" | "email" | "passwordHash"
>;

type SessionData = {
	refreshTokenHash: string;
	expiresAt: Date;
	userAgent?: string;
	ipAddress?: string;
};

export const authRepository = {
	async createUserWithSession(userData: NewUser, sessionData: SessionData) {
		return db.transaction(async (tx) => {
			const [user] = await tx.insert(users).values(userData).returning();

			if (!user) {
				throw new Error("User creation failed.");
			}

			await tx.insert(sessions).values({
				userId: user.id,
				...sessionData,
			});

			return user;
		});
	},

	async findUserByEmail(email: string) {
		const [user] = await db
			.select()
			.from(users)
			.where(eq(users.email, email))
			.limit(1);

		return user ?? null;
	},

	async createSession(userId: string, sessionData: SessionData) {
		const [session] = await db
			.insert(sessions)
			.values({
				userId,
				...sessionData,
			})
			.returning();

		return session;
	},

	async findActiveSessionByHash(refreshTokenHash: string) {
		const [record] = await db
			.select({
				session: sessions,
				user: users,
			})
			.from(sessions)
			.innerJoin(users, eq(sessions.userId, users.id))
			.where(
				and(
					eq(sessions.refreshTokenHash, refreshTokenHash),
					isNull(sessions.revokedAt),
					gt(sessions.expiresAt, new Date()),
				),
			)
			.limit(1);

		return record ?? null;
	},

	async rotateSession(oldTokenHash: string, newSessionData: SessionData) {
		return db.transaction(async (tx) => {
			const now = new Date();

			// Conditional update prevents concurrent token reuse.
			const [oldSession] = await tx
				.update(sessions)
				.set({
					revokedAt: now,
					lastUsedAt: now,
				})
				.where(
					and(
						eq(sessions.refreshTokenHash, oldTokenHash),
						isNull(sessions.revokedAt),
						gt(sessions.expiresAt, now),
					),
				)
				.returning({
					userId: sessions.userId,
				});

			if (!oldSession) {
				return false;
			}

			await tx.insert(sessions).values({
				userId: oldSession.userId,
				...newSessionData,
			});

			return true;
		});
	},

	async revokeSession(refreshTokenHash: string) {
		const [session] = await db
			.update(sessions)
			.set({
				revokedAt: new Date(),
			})
			.where(
				and(
					eq(sessions.refreshTokenHash, refreshTokenHash),
					isNull(sessions.revokedAt),
				),
			)
			.returning({
				id: sessions.id,
			});

		return Boolean(session);
	},
};
