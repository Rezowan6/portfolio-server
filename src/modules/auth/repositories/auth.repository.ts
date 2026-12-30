import { eq, gt } from "drizzle-orm";
import {
	BaseRepository,
	type Database,
	type DatabaseTransaction,
} from "@/core";
import { type TUserInsert, type TUserStatus, users } from "@/database/schema";
import type { UpdateProfileInput } from "../validations/auth.validation";

export class AuthRepository extends BaseRepository<typeof users> {
	constructor(database?: Database) {
		super(users, database);
	}

	createUser(input: TUserInsert) {
		return this.create(input);
	}

	findById(id: string) {
		return this.findOneBy({ column: users.id, value: id });
	}

	findByEmail(email: string) {
		return this.findOneBy({ column: users.email, value: email });
	}

	findByEmailAndStatus(email: string, status: TUserStatus) {
		return this.findManyBy([
			eq(users.email, email),
			eq(users.status, status),
		]).then((records) => records[0]);
	}

	withTransaction<T>(callback: (tx: DatabaseTransaction) => Promise<T>) {
		return this.transaction(callback);
	}

	updateProfileById(userId: string, input: UpdateProfileInput) {
		return this.updateOneBy([eq(users.id, userId)], {
			name: input.name,
			avatarUrl: input.avatarUrl,
		});
	}

	updatePasswordById(
		userId: string,
		passwordHash: string,
		executor: Database | DatabaseTransaction = this.db,
	) {
		return this.updateOneBy(
			[eq(users.id, userId)],
			{
				passwordHash,
			},
			executor,
		);
	}

	savePasswordResetToken(
		userId: string,
		resetTokenHash: string,
		expiresAt: Date,
	) {
		return this.updateOneBy([eq(users.id, userId)], {
			passwordResetTokenHash: resetTokenHash,
			passwordResetTokenExpiresAt: expiresAt,
		});
	}

	consumePasswordResetToken(
		tokenHash: string,
		passwordHash: string,
		now: Date,
		executor: Database | DatabaseTransaction = this.db,
	) {
		return this.updateOneBy(
			[
				eq(users.passwordResetTokenHash, tokenHash),
				gt(users.passwordResetTokenExpiresAt, now),
			],
			{
				passwordHash,
				passwordResetTokenHash: null,
				passwordResetTokenExpiresAt: null,
			},
			executor,
		);
	}
}
export const defaultAuthRepository = new AuthRepository();
