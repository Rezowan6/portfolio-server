import { Router } from "express";

import healthRouter from "./health.routes";
import rootRouter from "./root.routes";

const router = Router();

router.use(rootRouter);
router.use(healthRouter);

// Module routers will be registered here later.
// Example:
// router.use("/api/v1/users", userRouter);

export default router;
