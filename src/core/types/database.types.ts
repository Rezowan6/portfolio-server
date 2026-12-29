import type { db } from "@/config/db";

export type Database = typeof db;

export type DatabaseTransaction = Parameters<
	Parameters<Database["transaction"]>[0]
>[0];
