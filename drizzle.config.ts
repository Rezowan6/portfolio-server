import "dotenv/config";
import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL;

if (!url) {
	throw new Error("DATABASE_URL environment variable is not defined");
}

export default defineConfig({
	dialect: "postgresql",

	schema: "./src/database/schema/index.ts",

	out: "./drizzle",

	dbCredentials: {
		url: url,
	},

	strict: true,
	verbose: true,
});
