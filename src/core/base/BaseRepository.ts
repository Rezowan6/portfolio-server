import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { db } from "@/config/db";
import type * as schema from "@/database/schema";

type Database = NodePgDatabase<typeof schema>;

export abstract class BaseRepository {
	protected readonly db: Database;

	protected constructor(database: Database = db) {
		this.db = database;
	}

	protected async transaction<T>(
		callback: Parameters<typeof this.db.transaction>[0],
	): Promise<T> {
		return this.db.transaction(callback) as Promise<T>;
	}

	protected async execute<T>(operation: () => Promise<T>): Promise<T> {
		return operation();
	}
}
