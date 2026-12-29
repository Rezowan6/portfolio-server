import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";

import { env } from "./env";

export const initializeSocket = (httpServer: HttpServer) => {
	const io = new Server(httpServer, {
		cors: {
			origin: env.CORS_ORIGINS,
			credentials: true,
		},

		transports: ["websocket", "polling"],
	});

	io.on("connection", (_socket) => {
		// Module-specific events will be added later.
	});

	return io;
};
