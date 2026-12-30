import { eq, gt, isNull, ne } from "drizzle-orm";

import {
	BaseRepository,
	type Database,
	type DatabaseTransaction,
} from "@/core";
import { sessions, type TUserSessionInsert } from "@/database/schema";

export type TRotateRefreshTokenInput = {
	sessionId: string;
	userId: string;
	currentRefreshTokenHash: string;
	nextRefreshTokenHash: string;
	expiresAt: Date;
	lastUsedAt: Date;
};

type QueryExecutor = Database | DatabaseTransaction;

export class SessionRepository extends BaseRepository<typeof sessions> {
	constructor(database?: Database) {
		super(sessions, database);
	}

	createSession(input: TUserSessionInsert) {
		return this.create(input);
	}

	findById(sessionId: string) {
		return this.findOneBy({ column: sessions.id, value: sessionId });
	}

	findActiveByIdAndUserId(sessionId: string, userId: string, now: Date) {
		return this.findManyBy([
			eq(sessions.id, sessionId),
			eq(sessions.userId, userId),
			isNull(sessions.revokedAt),
			gt(sessions.expiresAt, now),
		]).then((sessions) => sessions[0]);
	}

	findActiveByUserId(userId: string, now: Date) {
		return this.findManyBy([
			eq(sessions.userId, userId),
			isNull(sessions.revokedAt),
			gt(sessions.expiresAt, now),
		]);
	}

	rotateRefreshToken(input: TRotateRefreshTokenInput) {
		const {
			sessionId,
			userId,
			currentRefreshTokenHash,
			nextRefreshTokenHash,
			expiresAt,
			lastUsedAt,
		} = input;

		return this.updateOneBy(
			[
				eq(sessions.id, sessionId),
				eq(sessions.userId, userId),
				eq(sessions.refreshTokenHash, currentRefreshTokenHash),
				isNull(sessions.revokedAt),
				gt(sessions.expiresAt, lastUsedAt),
			],
			{
				refreshTokenHash: nextRefreshTokenHash,
				expiresAt,
				lastUsedAt,
			},
		);
	}

	revokeByIdAndUserIdAndTokenHash(
		sessionId: string,
		userId: string,
		refreshTokenHash: string,
		revokedAt: Date,
	) {
		return this.updateOneBy(
			[
				eq(sessions.id, sessionId),
				eq(sessions.userId, userId),
				eq(sessions.refreshTokenHash, refreshTokenHash),
				isNull(sessions.revokedAt),
			],
			{
				revokedAt,
			},
		);
	}

	revokeByIdAndUserId(sessionId: string, userId: string, revokedAt: Date) {
		return this.updateOneBy(
			[
				eq(sessions.id, sessionId),
				eq(sessions.userId, userId),
				isNull(sessions.revokedAt),
			],
			{
				revokedAt,
			},
		);
	}

	revokeAllByUserId(
		userId: string,
		revokedAt: Date,
		executor: QueryExecutor = this.db,
	) {
		return this.updateManyBy(
			[eq(sessions.userId, userId), isNull(sessions.revokedAt)],
			{
				revokedAt,
			},
			executor,
		);
	}

	revokeOtherSessionsByUserId(
		userId: string,
		currentSessionId: string,
		revokedAt: Date,
		executor: QueryExecutor = this.db,
	) {
		return this.updateManyBy(
			[
				eq(sessions.userId, userId),
				ne(sessions.id, currentSessionId),
				isNull(sessions.revokedAt),
			],
			{
				revokedAt,
			},
			executor,
		);
	}
}

export const defaultSessionRepository = new SessionRepository();
