import { and, eq, gt, isNull } from "drizzle-orm";

import { BaseRepository } from "@/core";
import type { Database } from "@/core/types/database.types";
import { sessions, users } from "@/database/schema";

type NewUser = typeof users.$inferInsert;
type User = typeof users.$inferSelect;
type NewSession = typeof sessions.$inferInsert;
type Session = typeof sessions.$inferSelect;

export type CreateAuthSessionInput = Pick<
	NewSession,
	"userId" | "refreshTokenHash" | "expiresAt"
> &
	Partial<Pick<NewSession, "userAgent" | "ipAddress">>;

export class AuthRepository extends BaseRepository {
	constructor(database?: Database) {
		super(database);
	}

	async createUser(input: NewUser): Promise<User | undefined> {
		const [user] = await this.db.insert(users).values(input).returning();

		return user;
	}

	async findUserByEmail(email: string): Promise<User | undefined> {
		const [user] = await this.db
			.select()
			.from(users)
			.where(eq(users.email, email))
			.limit(1);

		return user;
	}

	async findUserById(userId: string): Promise<User | undefined> {
		const [user] = await this.db
			.select()
			.from(users)
			.where(eq(users.id, userId))
			.limit(1);

		return user;
	}

	async createSession(
		input: CreateAuthSessionInput,
	): Promise<Session | undefined> {
		const [session] = await this.db
			.insert(sessions)
			.values(input)
			.returning();

		return session;
	}

	async findActiveSessionWithUserByRefreshTokenHash(
		refreshTokenHash: string,
		now: Date = new Date(),
	): Promise<{ session: Session; user: User } | undefined> {
		const [result] = await this.db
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
					gt(sessions.expiresAt, now),
					eq(users.status, "active"),
				),
			)
			.limit(1);

		return result;
	}

	async rotateSessionRefreshToken(
		sessionId: string,
		currentRefreshTokenHash: string,
		nextRefreshTokenHash: string,
		expiresAt: Date,
		now: Date = new Date(),
	): Promise<Session | undefined> {
		const [session] = await this.db
			.update(sessions)
			.set({
				refreshTokenHash: nextRefreshTokenHash,
				expiresAt,
				lastUsedAt: now,
			})
			.where(
				and(
					eq(sessions.id, sessionId),
					eq(sessions.refreshTokenHash, currentRefreshTokenHash),
					isNull(sessions.revokedAt),
					gt(sessions.expiresAt, now),
				),
			)
			.returning();

		return session;
	}

	async revokeSession(
		sessionId: string,
		userId: string,
		now: Date = new Date(),
	): Promise<boolean> {
		const revokedSessions = await this.db
			.update(sessions)
			.set({ revokedAt: now })
			.where(
				and(
					eq(sessions.id, sessionId),
					eq(sessions.userId, userId),
					isNull(sessions.revokedAt),
				),
			)
			.returning({ id: sessions.id });

		return revokedSessions.length > 0;
	}

	async revokeAllUserSessions(
		userId: string,
		now: Date = new Date(),
	): Promise<number> {
		const revokedSessions = await this.db
			.update(sessions)
			.set({ revokedAt: now })
			.where(
				and(eq(sessions.userId, userId), isNull(sessions.revokedAt)),
			)
			.returning({ id: sessions.id });

		return revokedSessions.length;
	}
}
