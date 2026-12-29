import { Router } from "express";

import { env } from "@/config/env";
import { apiRateLimiter } from "@/middlewares/rateLimit.middleware";
import healthRouter from "./health.routes";
import rootRouter from "./root.routes";

const router = Router();
const apiRouter = Router();

router.use(rootRouter);
router.use(healthRouter);

// API-specific middleware stays scoped to versioned API routes.
apiRouter.use(apiRateLimiter);

// Register module routers on apiRouter as they are implemented.
// Example: apiRouter.use("/users", userRouter);

router.use(env.API_PREFIX, apiRouter);

export default router;
