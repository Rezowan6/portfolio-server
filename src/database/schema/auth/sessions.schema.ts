import {
	index,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";

import { users } from "./users.schema";

export const sessions = pgTable(
	"sessions",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		userId: uuid("user_id")
			.notNull()
			.references(() => users.id, {
				onDelete: "cascade",
			}),

		refreshTokenHash: varchar("refresh_token_hash", {
			length: 255,
		}).notNull(),

		userAgent: text("user_agent"),

		ipAddress: varchar("ip_address", {
			length: 45,
		}),

		expiresAt: timestamp("expires_at", {
			withTimezone: true,
		}).notNull(),

		lastUsedAt: timestamp("last_used_at", {
			withTimezone: true,
		}),

		revokedAt: timestamp("revoked_at", {
			withTimezone: true,
		}),

		createdAt: timestamp("created_at", {
			withTimezone: true,
		})
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("sessions_user_id_idx").on(table.userId),

		uniqueIndex("sessions_refresh_token_hash_unique").on(
			table.refreshTokenHash,
		),
	],
);

export type TUserSession = typeof sessions.$inferSelect;
export type TUserSessionInsert = typeof sessions.$inferInsert;
