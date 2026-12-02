/**
 * Shared TypeScript contracts for LifeOS Web, Mobile, and API integration.
 */

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type ClientType = "web" | "mobile";

export type ServiceStatus = "ok" | "degraded" | "error";

export interface HealthResponse {
  status: ServiceStatus;
  service: string;
  version: string;
  environment: string;
  ai_enabled: boolean;
  timestamp: string;
}

export interface DependencyCheck {
  status: "connected" | "disconnected";
  latency_ms: number | null;
  detail?: string | null;
}

export interface DatabaseHealthResponse {
  status: ServiceStatus;
  database: DependencyCheck;
  timestamp: string;
}

export interface ReadinessResponse {
  status: ServiceStatus;
  database: DependencyCheck;
  redis: DependencyCheck;
  timestamp: string;
}

export interface ApiErrorDetail {
  field?: string | null;
  message: string;
  type?: string | null;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    request_id?: string | null;
    details?: ApiErrorDetail[];
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

/* -------------------------------------------------------------------------- */
/* Phase 1: Identity, Authentication, Profile & Settings                      */
/* -------------------------------------------------------------------------- */

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  is_active: boolean;
  email_verified: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  theme_mode: ThemeMode;
  timezone: string;
  locale: string;
  week_starts_on: number;
  email_notifications_enabled: boolean;
  push_notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface SessionInfo {
  id: string;
  client_type: ClientType;
  user_agent: string | null;
  ip_address: string | null;
  created_at: string;
  last_used_at: string | null;
  expires_at: string;
  is_current: boolean;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshRequest {
  refresh_token?: string | null;
}

export interface LogoutRequest {
  refresh_token?: string | null;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  refresh_token?: string | null;
  session_id: string;
  user: UserProfile;
  settings: UserSettings;
}

export interface CurrentAuthResponse {
  user: UserProfile;
  settings: UserSettings;
  session: SessionInfo;
}

export interface UserWithSettingsResponse {
  user: UserProfile;
  settings: UserSettings;
}

export interface SessionListResponse {
  sessions: SessionInfo[];
}

export interface UpdateProfileRequest {
  full_name?: string;
  avatar_url?: string | null;
}

export interface UpdateUserSettingsRequest {
  theme_mode?: ThemeMode;
  timezone?: string;
  locale?: string;
  week_starts_on?: number;
  email_notifications_enabled?: boolean;
  push_notifications_enabled?: boolean;
}

export interface MessageResponse {
  message: string;
}

/* -------------------------------------------------------------------------- */
/* Phase 2: Productivity — Categories, Tags, Projects, Tasks, Calendar, etc.  */
/* -------------------------------------------------------------------------- */

export type ProjectStatus = "active" | "on_hold" | "completed" | "archived";
export type TaskStatus = "todo" | "in_progress" | "completed" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type ReminderStatus = "pending" | "completed" | "dismissed";
export type TaskSortBy =
  | "created_at"
  | "due_date"
  | "priority"
  | "position"
  | "updated_at"
  | "title";
export type SortOrder = "asc" | "desc";

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string | null;
  created_at: string;
  updated_at: string;
}

export interface CategoryCreateRequest {
  name: string;
  color?: string;
  icon?: string | null;
}

export interface CategoryUpdateRequest {
  name?: string;
  color?: string;
  icon?: string | null;
}

export interface CategoryListResponse {
  items: Category[];
  total: number;
}

export interface Tag {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface TagCreateRequest {
  name: string;
  color?: string;
}

export interface TagUpdateRequest {
  name?: string;
  color?: string;
}

export interface TagListResponse {
  items: Tag[];
  total: number;
}

export interface ProjectSummary {
  id: string;
  name: string;
  color: string;
  status: ProjectStatus;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color: string;
  status: ProjectStatus;
  start_date: string | null;
  due_date: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  total_tasks: number;
  completed_tasks: number;
  progress_percent: number;
}

export interface ProjectCreateRequest {
  name: string;
  description?: string | null;
  color?: string;
  status?: ProjectStatus;
  start_date?: string | null;
  due_date?: string | null;
}

export interface ProjectUpdateRequest {
  name?: string;
  description?: string | null;
  color?: string;
  status?: ProjectStatus;
  start_date?: string | null;
  due_date?: string | null;
}

export interface ProjectListResponse extends PaginatedResponse<Project> {}

export interface SubtaskSummary {
  id: string;
  parent_task_id: string | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  completed_at: string | null;
  position: number;
}

export interface Task {
  id: string;
  user_id: string;
  project_id: string | null;
  category_id: string | null;
  parent_task_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  start_at: string | null;
  completed_at: string | null;
  position: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  project: ProjectSummary | null;
  category: Category | null;
  tags: Tag[];
  subtask_count: number;
  completed_subtask_count: number;
}

export interface TaskDetail extends Task {
  subtasks: SubtaskSummary[];
  reminders: Reminder[];
}

export interface TaskCreateRequest {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  project_id?: string | null;
  category_id?: string | null;
  parent_task_id?: string | null;
  due_date?: string | null;
  start_at?: string | null;
  position?: number;
  tag_ids?: string[];
}

export interface TaskUpdateRequest {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  project_id?: string | null;
  category_id?: string | null;
  parent_task_id?: string | null;
  due_date?: string | null;
  start_at?: string | null;
  position?: number;
  tag_ids?: string[];
}

export interface TaskListQuery {
  status?: TaskStatus;
  priority?: TaskPriority;
  project_id?: string;
  category_id?: string;
  tag_id?: string;
  parent_task_id?: string;
  root_only?: boolean;
  include_archived?: boolean;
  due_before?: string;
  due_after?: string;
  search?: string;
  sort_by?: TaskSortBy;
  sort_order?: SortOrder;
  page?: number;
  page_size?: number;
}

export interface TaskListResponse extends PaginatedResponse<Task> {}

export interface CalendarEvent {
  id: string;
  user_id: string;
  project_id: string | null;
  task_id: string | null;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  all_day: boolean;
  location: string | null;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface CalendarEventCreateRequest {
  title: string;
  description?: string | null;
  start_at: string;
  end_at: string;
  all_day?: boolean;
  location?: string | null;
  color?: string;
  project_id?: string | null;
  task_id?: string | null;
}

export interface CalendarEventUpdateRequest {
  title?: string;
  description?: string | null;
  start_at?: string;
  end_at?: string;
  all_day?: boolean;
  location?: string | null;
  color?: string;
  project_id?: string | null;
  task_id?: string | null;
}

export interface CalendarEventListResponse {
  items: CalendarEvent[];
  total: number;
}

export interface CalendarFeedResponse {
  start_at: string;
  end_at: string;
  events: CalendarEvent[];
  tasks: Task[];
}

export interface Reminder {
  id: string;
  user_id: string;
  task_id: string | null;
  event_id: string | null;
  title: string;
  remind_at: string;
  status: ReminderStatus;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReminderCreateRequest {
  title: string;
  remind_at: string;
  task_id?: string | null;
  event_id?: string | null;
}

export interface ReminderUpdateRequest {
  title?: string;
  remind_at?: string;
  status?: ReminderStatus;
  task_id?: string | null;
  event_id?: string | null;
}

export interface ReminderListResponse extends PaginatedResponse<Reminder> {}

export interface ProductivityStats {
  total_tasks: number;
  todo_tasks: number;
  in_progress_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  due_today_tasks: number;
  completion_rate: number;
}

export interface DashboardProjectProgress {
  id: string;
  name: string;
  color: string;
  status: ProjectStatus;
  due_date: string | null;
  total_tasks: number;
  completed_tasks: number;
  progress_percent: number;
}

export interface DashboardSummary {
  generated_at: string;
  today_date: string;
  stats: ProductivityStats;
  today_tasks: Task[];
  overdue_tasks: Task[];
  upcoming_tasks: Task[];
  today_events: CalendarEvent[];
  upcoming_reminders: Reminder[];
  project_progress: DashboardProjectProgress[];
}
