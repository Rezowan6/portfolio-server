import { pgEnum } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["admin", "editor"]);

export const userStatusEnum = pgEnum("user_status", ["active", "suspended"]);
