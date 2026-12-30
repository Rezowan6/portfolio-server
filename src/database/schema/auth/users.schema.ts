import { sql } from "drizzle-orm";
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
		role: userRoleEnum("role").default("editor").notNull(),
		status: userStatusEnum("status").default("active").notNull(),
		avatarUrl: text("avatar_url"),

		emailVerifiedAt: timestamp("email_verified_at", {
			withTimezone: true,
		}),

		passwordResetTokenHash: varchar("password_reset_token_hash", {
			length: 255,
		}),
		passwordResetTokenExpiresAt: timestamp("password_reset_token_expires_at", {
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
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(table) => [
		uniqueIndex("users_email_unique").on(table.email),
		uniqueIndex("user_password_reset_token_hash_unique").on(
			table.passwordResetTokenHash,
		),
		uniqueIndex("users_single_admin_unique")
			.on(table.role)
			.where(sql`${table.role} = 'admin'`),
	],
);

export type TUser = typeof users.$inferSelect;
export type TUserInsert = typeof users.$inferInsert;
