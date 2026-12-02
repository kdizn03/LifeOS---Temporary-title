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

/* -------------------------------------------------------------------------- */
/* Phase 2: Productivity Schemas                                              */
/* -------------------------------------------------------------------------- */

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code");

export const projectStatusSchema = z.enum(["active", "on_hold", "completed", "archived"]);
export const taskStatusSchema = z.enum(["todo", "in_progress", "completed", "cancelled"]);
export const taskPrioritySchema = z.enum(["low", "medium", "high", "urgent"]);
export const reminderStatusSchema = z.enum(["pending", "completed", "dismissed"]);

export const categorySchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string(),
  color: z.string(),
  icon: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const categoryListResponseSchema = z.object({
  items: z.array(categorySchema),
  total: z.number().int(),
});

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80),
  color: hexColorSchema.default("#632D40"),
  icon: z.string().trim().max(40).nullable().optional(),
});

export const tagSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string(),
  color: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const tagListResponseSchema = z.object({
  items: z.array(tagSchema),
  total: z.number().int(),
});

export const tagFormSchema = z.object({
  name: z.string().trim().min(1, "Tag name is required").max(60),
  color: hexColorSchema.default("#D5B995"),
});

export const projectSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  color: z.string(),
  status: projectStatusSchema,
});

export const projectSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  color: z.string(),
  status: projectStatusSchema,
  start_date: z.string().nullable(),
  due_date: z.string().nullable(),
  archived_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  total_tasks: z.number().int(),
  completed_tasks: z.number().int(),
  progress_percent: z.number(),
});

export const projectListResponseSchema = z.object({
  items: z.array(projectSchema),
  total: z.number().int(),
  page: z.number().int(),
  page_size: z.number().int(),
});

export const projectFormSchema = z.object({
  name: z.string().trim().min(1, "Project name is required").max(140),
  description: z.string().max(4000).optional(),
  color: hexColorSchema.default("#632D40"),
  status: projectStatusSchema.default("active"),
  due_date: z.string().optional(),
});

export const subtaskSummarySchema = z.object({
  id: z.string().uuid(),
  parent_task_id: z.string().uuid().nullable(),
  title: z.string(),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  due_date: z.string().nullable(),
  completed_at: z.string().nullable(),
  position: z.number().int(),
});

export const reminderSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  task_id: z.string().uuid().nullable(),
  event_id: z.string().uuid().nullable(),
  title: z.string(),
  remind_at: z.string(),
  status: reminderStatusSchema,
  delivered_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const reminderListResponseSchema = z.object({
  items: z.array(reminderSchema),
  total: z.number().int(),
  page: z.number().int(),
  page_size: z.number().int(),
});

export const taskSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  project_id: z.string().uuid().nullable(),
  category_id: z.string().uuid().nullable(),
  parent_task_id: z.string().uuid().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  due_date: z.string().nullable(),
  start_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  position: z.number().int(),
  archived_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  project: projectSummarySchema.nullable(),
  category: categorySchema.nullable(),
  tags: z.array(tagSchema),
  subtask_count: z.number().int(),
  completed_subtask_count: z.number().int(),
});

export const taskDetailSchema = taskSchema.extend({
  subtasks: z.array(subtaskSummarySchema),
  reminders: z.array(reminderSchema),
});

export const taskListResponseSchema = z.object({
  items: z.array(taskSchema),
  total: z.number().int(),
  page: z.number().int(),
  page_size: z.number().int(),
});

export const taskFormSchema = z.object({
  title: z.string().trim().min(1, "Task title is required").max(240),
  description: z.string().max(10000).optional(),
  status: taskStatusSchema.default("todo"),
  priority: taskPrioritySchema.default("medium"),
  project_id: z.string().optional(),
  category_id: z.string().optional(),
  due_date: z.string().optional(),
});

export const calendarEventSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  project_id: z.string().uuid().nullable(),
  task_id: z.string().uuid().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  start_at: z.string(),
  end_at: z.string(),
  all_day: z.boolean(),
  location: z.string().nullable(),
  color: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const calendarEventListResponseSchema = z.object({
  items: z.array(calendarEventSchema),
  total: z.number().int(),
});

export const calendarFeedResponseSchema = z.object({
  start_at: z.string(),
  end_at: z.string(),
  events: z.array(calendarEventSchema),
  tasks: z.array(taskSchema),
});

export const calendarEventFormSchema = z.object({
  title: z.string().trim().min(1, "Event title is required").max(240),
  description: z.string().max(4000).optional(),
  start_at: z.string().min(1, "Start date/time is required"),
  end_at: z.string().min(1, "End date/time is required"),
  all_day: z.boolean().default(false),
  location: z.string().max(240).optional(),
  color: hexColorSchema.default("#632D40"),
});

export const reminderFormSchema = z.object({
  title: z.string().trim().min(1, "Reminder title is required").max(240),
  remind_at: z.string().min(1, "Reminder time is required"),
  task_id: z.string().optional(),
  event_id: z.string().optional(),
});

export const productivityStatsSchema = z.object({
  total_tasks: z.number().int(),
  todo_tasks: z.number().int(),
  in_progress_tasks: z.number().int(),
  completed_tasks: z.number().int(),
  overdue_tasks: z.number().int(),
  due_today_tasks: z.number().int(),
  completion_rate: z.number(),
});

export const dashboardProjectProgressSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  color: z.string(),
  status: projectStatusSchema,
  due_date: z.string().nullable(),
  total_tasks: z.number().int(),
  completed_tasks: z.number().int(),
  progress_percent: z.number(),
});

export const dashboardSummarySchema = z.object({
  generated_at: z.string(),
  today_date: z.string(),
  stats: productivityStatsSchema,
  today_tasks: z.array(taskSchema),
  overdue_tasks: z.array(taskSchema),
  upcoming_tasks: z.array(taskSchema),
  today_events: z.array(calendarEventSchema),
  upcoming_reminders: z.array(reminderSchema),
  project_progress: z.array(dashboardProjectProgressSchema),
});

export type ThemeModeSchema = z.infer<typeof themeModeSchema>;
export type HealthResponseSchema = z.infer<typeof healthResponseSchema>;
export type DatabaseHealthResponseSchema = z.infer<typeof databaseHealthResponseSchema>;
export type ReadinessResponseSchema = z.infer<typeof readinessResponseSchema>;
export type RegisterFormValues = z.infer<typeof registerFormSchema>;
export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;
export type UpdateUserSettingsFormValues = z.infer<typeof updateUserSettingsSchema>;
export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
export type TagFormValues = z.infer<typeof tagFormSchema>;
export type ProjectFormValues = z.infer<typeof projectFormSchema>;
export type TaskFormValues = z.infer<typeof taskFormSchema>;
export type CalendarEventFormValues = z.infer<typeof calendarEventFormSchema>;
export type ReminderFormValues = z.infer<typeof reminderFormSchema>;
