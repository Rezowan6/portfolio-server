import { BaseRepository } from "@/core";
import type { Database } from "@/core/types/database.types";
import { type TUser, users } from "@/database/schema";

export class AuthRepository extends BaseRepository<typeof users> {
	constructor(database?: Database) {
		super(users, database);
	}

	findById(id: string) {
		return this.findOneBy({ column: users.id, value: id });
	}

	findByEmail(email: string) {
		return this.findOneBy({ column: users.email, value: email });
	}

	createUser(input: TUser) {
		return this.create(input);
	}
}
