import { z } from "zod";

export const themeModeSchema = z.enum(["light", "dark", "system"]);

export const serviceStatusSchema = z.enum(["ok", "degraded", "error"]);

export const healthResponseSchema = z.object({
  status: serviceStatusSchema,
  service: z.string(),
  version: z.string(),
  environment: z.string(),
  ai_enabled: z.boolean(),
  timestamp: z.string(),
});

export const dependencyCheckSchema = z.object({
  status: z.enum(["connected", "disconnected"]),
  latency_ms: z.number().nullable(),
  detail: z.string().nullable().optional(),
});

export const databaseHealthResponseSchema = z.object({
  status: serviceStatusSchema,
  database: dependencyCheckSchema,
  timestamp: z.string(),
});

export const readinessResponseSchema = z.object({
  status: serviceStatusSchema,
  database: dependencyCheckSchema,
  redis: dependencyCheckSchema,
  timestamp: z.string(),
});

export const apiErrorDetailSchema = z.object({
  field: z.string().nullable().optional(),
  message: z.string(),
  type: z.string().nullable().optional(),
});

export const apiErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    request_id: z.string().nullable().optional(),
    details: z.array(apiErrorDetailSchema).optional(),
  }),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
});

export type ThemeModeSchema = z.infer<typeof themeModeSchema>;
export type HealthResponseSchema = z.infer<typeof healthResponseSchema>;
export type DatabaseHealthResponseSchema = z.infer<typeof databaseHealthResponseSchema>;
export type ReadinessResponseSchema = z.infer<typeof readinessResponseSchema>;
