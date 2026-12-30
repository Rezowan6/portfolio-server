import { and, eq, type GetColumnData, type SQL } from "drizzle-orm";
import type { PgTable, PgUpdateSetSource } from "drizzle-orm/pg-core";

import { db } from "@/config/db";
import type {
	Database,
	DatabaseTransaction,
} from "@/core/types/database.types";

type TableColumn<TTable extends PgTable> =
	TTable["_"]["columns"][keyof TTable["_"]["columns"]];

type _FindOneByParams<TColumn> = {
	column: TColumn;
	value: TColumn extends TableColumn<infer _TTable>
		? GetColumnData<TColumn, "raw">
		: never;
};

export abstract class BaseRepository<TTable extends PgTable> {
	protected readonly db: Database;
	protected readonly table: TTable;

	protected constructor(table: TTable, database: Database = db) {
		this.db = database;
		this.table = table;
	}

	protected async create(
		input: TTable["$inferInsert"],
		executor: Database | DatabaseTransaction = this.db,
	): Promise<TTable["$inferSelect"] | undefined> {
		const [record] = await executor
			.insert(this.table as PgTable)
			.values(input as PgTable["$inferInsert"])
			.returning();

		return record as TTable["$inferSelect"] | undefined;
	}

	protected async updateOneBy(
		conditions: SQL[],
		values: PgUpdateSetSource<TTable>,
		executor: Database | DatabaseTransaction = this.db,
	): Promise<TTable["$inferSelect"] | undefined> {
		const [record] = await executor
			.update(this.table as PgTable)
			.set(values)
			.where(and(...conditions))
			.returning();

		return record as TTable["$inferSelect"] | undefined;
	}

	protected async updateManyBy(
		conditions: SQL[],
		values: PgUpdateSetSource<TTable>,
		executor: Database | DatabaseTransaction = this.db,
	): Promise<TTable["$inferSelect"][]> {
		return executor
			.update(this.table as PgTable)
			.set(values)
			.where(and(...conditions))
			.returning() as Promise<TTable["$inferSelect"][]>;
	}

	protected async findOneBy<TColumn extends TableColumn<TTable>>(params: {
		column: TColumn;
		value: GetColumnData<TColumn, "raw">;
	}): Promise<TTable["$inferSelect"] | undefined> {
		const [record] = await this.db
			.select()
			.from(this.table as PgTable)
			.where(eq(params.column, params.value))
			.limit(1);

		return record as TTable["$inferSelect"] | undefined;
	}

	protected async findManyBy(
		conditions: SQL[],
	): Promise<TTable["$inferSelect"][]> {
		return this.db
			.select()
			.from(this.table as PgTable)
			.where(and(...conditions)) as Promise<TTable["$inferSelect"][]>;
	}

	protected transaction<T>(
		callback: (tx: DatabaseTransaction) => Promise<T>,
	): Promise<T> {
		return this.db.transaction(callback);
	}
}
