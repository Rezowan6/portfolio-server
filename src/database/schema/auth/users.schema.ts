import {
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";

import { userRoleEnum, userStatusEnum } from "../enums";

export const users = pgTable(
	"users",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		name: varchar("name", { length: 100 }).notNull(),
		email: varchar("email", { length: 255 }).notNull(),
		passwordHash: varchar("password_hash", {
			length: 255,
		}).notNull(),
		role: userRoleEnum("role").default("admin").notNull(),
		status: userStatusEnum("status").default("active").notNull(),
		avatarUrl: text("avatar_url"),

		emailVerifiedAt: timestamp("email_verified_at", {
			withTimezone: true,
		}),

		createdAt: timestamp("created_at", {
			withTimezone: true,
		})
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", {
			withTimezone: true,
		})
			.defaultNow()
			.notNull(),
	},
	(table) => [uniqueIndex("users_email_unique").on(table.email)],
);

export type TUser = typeof users.$inferInsert;
