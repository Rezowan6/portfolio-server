import { createServer } from "node:http";

import { app } from "./app";
import { pool } from "./config/db";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { initializeSocket } from "./config/socket";

const httpServer = createServer(app);

const io = initializeSocket(httpServer);

const bootstrap = async () => {
	try {
		await pool.query("SELECT 1");

		logger.info("PostgreSQL connected successfully.");

		httpServer.listen(env.PORT, () => {
			logger.info(`Server running at http://localhost:${env.PORT}`);

			logger.info("Socket.IO server initialized.");
		});
	} catch (error) {
		logger.fatal(error, "Server startup failed.");

		await pool.end();

		process.exit(1);
	}
};

const shutdown = async (signal: string) => {
	logger.info(`${signal} received. Shutting down...`);

	io.close(async () => {
		httpServer.close(async () => {
			await pool.end();

			logger.info("Server shutdown completed.");

			process.exit(0);
		});
	});
};

process.on("SIGINT", () => void shutdown("SIGINT"));

process.on("SIGTERM", () => void shutdown("SIGTERM"));

void bootstrap();
