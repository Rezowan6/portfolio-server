import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../database/schema";

import { env } from "./env";

export const pool = new Pool({
	connectionString: env.DATABASE_URL,
	max: env.DATABASE_POOL_MAX,
	idleTimeoutMillis: 30_000,
	connectionTimeoutMillis: 10_000,
	...(env.DATABASE_SSL
		? {
				ssl: {
					rejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED,
				},
			}
		: {}),
});

pool.on("error", (error) => {
	console.error("Unexpected PostgreSQL pool error:", error);
});

export const db = drizzle(pool, { schema });
