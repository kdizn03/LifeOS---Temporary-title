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

/* -------------------------------------------------------------------------- */
/* Phase 1: Identity, Authentication, Profile & Settings Schemas              */
/* -------------------------------------------------------------------------- */

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter")
  .regex(/[a-z]/, "Password must include at least one lowercase letter")
  .regex(/\d/, "Password must include at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must include at least one special character");

export const registerFormSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(120, "Full name must be at most 120 characters"),
  email: z.string().trim().email("Enter a valid email address").max(320),
  password: passwordSchema,
});

export const loginFormSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(320),
  password: z.string().min(1, "Password is required").max(128),
});

export const updateProfileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name cannot be blank")
    .max(120, "Full name must be at most 120 characters")
    .optional(),
  avatar_url: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) => val === "" || val.startsWith("http://") || val.startsWith("https://"),
      "Avatar URL must start with http:// or https://",
    )
    .nullable()
    .optional(),
});

export const updateUserSettingsSchema = z.object({
  theme_mode: themeModeSchema.optional(),
  timezone: z.string().trim().min(1, "Timezone is required").max(64).optional(),
  locale: z.string().trim().min(2, "Locale is required").max(16).optional(),
  week_starts_on: z.number().int().min(0).max(6).optional(),
  email_notifications_enabled: z.boolean().optional(),
  push_notifications_enabled: z.boolean().optional(),
});

export const userProfileSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  full_name: z.string(),
  avatar_url: z.string().nullable(),
  is_active: z.boolean(),
  email_verified: z.boolean(),
  last_login_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const userSettingsSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  theme_mode: themeModeSchema,
  timezone: z.string(),
  locale: z.string(),
  week_starts_on: z.number().int().min(0).max(6),
  email_notifications_enabled: z.boolean(),
  push_notifications_enabled: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const sessionInfoSchema = z.object({
  id: z.string().uuid(),
  client_type: z.enum(["web", "mobile"]),
  user_agent: z.string().nullable(),
  ip_address: z.string().nullable(),
  created_at: z.string(),
  last_used_at: z.string().nullable(),
  expires_at: z.string(),
  is_current: z.boolean(),
});

export const authTokenResponseSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.literal("bearer"),
  expires_in: z.number().int().positive(),
  refresh_token: z.string().nullable().optional(),
  session_id: z.string().uuid(),
  user: userProfileSchema,
  settings: userSettingsSchema,
});

export const currentAuthResponseSchema = z.object({
  user: userProfileSchema,
  settings: userSettingsSchema,
  session: sessionInfoSchema,
});

export const userWithSettingsResponseSchema = z.object({
  user: userProfileSchema,
  settings: userSettingsSchema,
});

export const sessionListResponseSchema = z.object({
  sessions: z.array(sessionInfoSchema),
});

export const messageResponseSchema = z.object({
  message: z.string(),
});

export type ThemeModeSchema = z.infer<typeof themeModeSchema>;
export type HealthResponseSchema = z.infer<typeof healthResponseSchema>;
export type DatabaseHealthResponseSchema = z.infer<typeof databaseHealthResponseSchema>;
export type ReadinessResponseSchema = z.infer<typeof readinessResponseSchema>;
export type RegisterFormValues = z.infer<typeof registerFormSchema>;
export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;
export type UpdateUserSettingsFormValues = z.infer<typeof updateUserSettingsSchema>;
