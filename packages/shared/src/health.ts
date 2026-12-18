import { z } from "zod";

/** Response of GET /health (REQ-API-001). */
export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
