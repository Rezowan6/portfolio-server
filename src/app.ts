import express from "express";
import { globalMiddlewares } from "./middlewares";
import { errorHandler } from "./middlewares/error.middleware";
import { notFoundMiddleware } from "./middlewares/notFound.middleware";
import routes from "./routes";

export const app = express();

app.disable("x-powered-by");

// Register global middlewares.
app.use(...globalMiddlewares);

// Register application routes.
app.use("/api/v1", routes);

// Handle unknown routes.
app.use(notFoundMiddleware);

// Centralized error handler must be last.
app.use(errorHandler);
