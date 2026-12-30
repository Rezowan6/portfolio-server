import { randomUUID } from "node:crypto";

/**
 * Generates a cryptographically secure UUID v4.
 */
export const generateUUID = (): string => randomUUID();
