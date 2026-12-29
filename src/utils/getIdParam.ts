import type { Request } from "express";

import { idParamSchema } from "@/validations/common.schema";

export const getIdParam = (req: Request): string => {
	const { id } = idParamSchema.parse(req.params);

	return id;
};
