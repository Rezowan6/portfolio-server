import { eq } from "drizzle-orm";
import { BaseRepository } from "@/core";
import type { Database } from "@/core/types/database.types";
import {
	sessions,
	type TUser,
	type TUserSession,
	type TUserStatus,
	users,
} from "@/database/schema";

export class AuthRepository extends BaseRepository<typeof users> {
	constructor(database?: Database) {
		super(users, database);
	}

	createUser(input: TUser) {
		return this.create(input);
	}

	async createSession(input: TUserSession) {
		const [session] = await this.db.insert(sessions).values(input).returning();

		return session;
	}
	findById(id: string) {
		return this.findOneBy({ column: users.id, value: id });
	}

	findByEmail(email: string) {
		return this.findOneBy({ column: users.email, value: email });
	}

	findByEmailAndStatus(email: string, status: TUserStatus) {
		return this.findManyBy([eq(users.email, email), eq(users.status, status)]);
	}
}
export const defaultAuthRepository = new AuthRepository();
