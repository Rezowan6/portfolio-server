import { BaseRepository, type Database } from "@/core";
import { sessions, type TUserSession } from "@/database/schema";

export class SessionRepository extends BaseRepository<typeof sessions> {
	constructor(database?: Database) {
		super(sessions, database);
	}

	createSession(input: TUserSession) {
		return this.create(input);
	}
}

export const defaultSessionRepository = new SessionRepository();
