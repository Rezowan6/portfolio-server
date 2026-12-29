import { Router } from "express";

import { env } from "@/config/env";
import { apiRateLimiter } from "@/middlewares/rateLimit.middleware";
import authRouter from "@/modules/auth/routes/auth.routes";
import healthRouter from "./health.routes";
import rootRouter from "./root.routes";

const router = Router();
const apiRouter = Router();

router.use(rootRouter);
router.use(healthRouter);

// API-specific middleware stays scoped to versioned API routes.
apiRouter.use(apiRateLimiter);

apiRouter.use("/auth", authRouter);

router.use(env.API_PREFIX, apiRouter);

export default router;
