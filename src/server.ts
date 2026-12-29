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

let isShuttingDown = false;

const shutdown = (signal: string) => {
	if (isShuttingDown) return;

	isShuttingDown = true;

	logger.info(`${signal} received. Shutting down...`);

	io.close(() => {
		void pool
			.end()
			.then(() => {
				logger.info("Server shutdown completed.");

				process.exitCode = 0;
			})
			.catch((error) => {
				logger.error(error, "Server shutdown failed.");

				process.exitCode = 1;
			});
	});
};

process.on("SIGINT", () => shutdown("SIGINT"));

process.on("SIGTERM", () => shutdown("SIGTERM"));

void bootstrap();
