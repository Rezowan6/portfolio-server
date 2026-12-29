import { db } from "@/config/db";
import type {
	Database,
	DatabaseTransaction,
} from "@/core/types/database.types";

export abstract class BaseRepository {
	protected readonly db: Database;

	protected constructor(database: Database = db) {
		this.db = database;
	}

	protected transaction<T>(
		callback: (transaction: DatabaseTransaction) => Promise<T>,
	): Promise<T> {
		return this.db.transaction(callback);
	}
}
