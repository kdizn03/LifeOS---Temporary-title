import {
  apiErrorEnvelopeSchema,
  authTokenResponseSchema,
  calendarEventListResponseSchema,
  calendarEventSchema,
  calendarFeedResponseSchema,
  categoryListResponseSchema,
  categorySchema,
  currentAuthResponseSchema,
  dashboardSummarySchema,
  databaseHealthResponseSchema,
  healthResponseSchema,
  messageResponseSchema,
  projectListResponseSchema,
  projectSchema,
  readinessResponseSchema,
  reminderListResponseSchema,
  reminderSchema,
  sessionListResponseSchema,
  tagListResponseSchema,
  tagSchema,
  taskDetailSchema,
  taskListResponseSchema,
  taskSchema,
  userProfileSchema,
  userSettingsSchema,
  userWithSettingsResponseSchema,
} from "@lifeos/schemas";
import { API_V1_PATH, stripTrailingSlash } from "@lifeos/shared";
import type {
  ApiErrorDetail,
  AuthTokenResponse,
  CalendarEvent,
  CalendarEventCreateRequest,
  CalendarEventListResponse,
  CalendarEventUpdateRequest,
  CalendarFeedResponse,
  Category,
  CategoryCreateRequest,
  CategoryListResponse,
  CategoryUpdateRequest,
  ClientType,
  CurrentAuthResponse,
  DashboardSummary,
  DatabaseHealthResponse,
  HealthResponse,
  LoginRequest,
  LogoutRequest,
  MessageResponse,
  Project,
  ProjectCreateRequest,
  ProjectListResponse,
  ProjectStatus,
  ProjectUpdateRequest,
  ReadinessResponse,
  RefreshRequest,
  RegisterRequest,
  Reminder,
  ReminderCreateRequest,
  ReminderListResponse,
  ReminderStatus,
  ReminderUpdateRequest,
  SessionListResponse,
  Tag,
  TagCreateRequest,
  TagListResponse,
  TagUpdateRequest,
  Task,
  TaskCreateRequest,
  TaskDetail,
  TaskListQuery,
  TaskListResponse,
  TaskStatus,
  TaskUpdateRequest,
  UpdateProfileRequest,
  UpdateUserSettingsRequest,
  UserProfile,
  UserSettings,
  UserWithSettingsResponse,
} from "@lifeos/types";
import type { z } from "zod";

export interface ApiClientConfig {
  baseUrl: string;
  timeoutMs?: number;
  clientType?: ClientType;
  credentials?: RequestCredentials;
  getAccessToken?: () => Promise<string | null> | string | null;
  getCsrfToken?: () => string | null;
  onUnauthorizedRefresh?: () => Promise<string | null>;
  defaultHeaders?: Record<string, string>;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly requestId?: string | null;
  public readonly details?: ApiErrorDetail[];

  constructor(params: {
    message: string;
    status: number;
    code: string;
    requestId?: string | null;
    details?: ApiErrorDetail[];
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId;
    this.details = params.details;
  }
}

interface InternalRequestOptions<T> extends RequestInit {
  schema?: z.ZodType<T>;
  skipAuthRefresh?: boolean;
  includeCsrf?: boolean;
}

function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export class LifeOSApiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly clientType: ClientType;
  private readonly credentials?: RequestCredentials;
  private readonly getAccessToken?: ApiClientConfig["getAccessToken"];
  private readonly getCsrfToken?: ApiClientConfig["getCsrfToken"];
  private readonly onUnauthorizedRefresh?: ApiClientConfig["onUnauthorizedRefresh"];
  private readonly defaultHeaders: Record<string, string>;
  private activeRefreshPromise: Promise<string | null> | null = null;

  constructor(config: ApiClientConfig) {
    this.baseUrl = stripTrailingSlash(config.baseUrl);
    this.timeoutMs = config.timeoutMs ?? 10_000;
    this.clientType = config.clientType ?? "web";
    this.credentials = config.credentials;
    this.getAccessToken = config.getAccessToken;
    this.getCsrfToken = config.getCsrfToken;
    this.onUnauthorizedRefresh = config.onUnauthorizedRefresh;
    this.defaultHeaders = config.defaultHeaders ?? {};
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  private async runSingleFlightRefresh(): Promise<string | null> {
    if (!this.onUnauthorizedRefresh) {
      return null;
    }
    if (!this.activeRefreshPromise) {
      this.activeRefreshPromise = this.onUnauthorizedRefresh().finally(() => {
        this.activeRefreshPromise = null;
      });
    }
    return this.activeRefreshPromise;
  }

  public async request<T>(path: string, options: InternalRequestOptions<T> = {}): Promise<T> {
    return this.executeRequest(path, options, false);
  }

  private async executeRequest<T>(
    path: string,
    options: InternalRequestOptions<T>,
    isRetry: boolean,
  ): Promise<T> {
    const {
      schema,
      headers: customHeaders,
      skipAuthRefresh = false,
      includeCsrf = false,
      ...init
    } = options;

    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${this.baseUrl}${API_V1_PATH}${normalizedPath}`;

    const headers = new Headers({
      Accept: "application/json",
      "X-Client-Type": this.clientType,
      ...this.defaultHeaders,
    });

    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    if (customHeaders) {
      new Headers(customHeaders).forEach((value, key) => {
        headers.set(key, value);
      });
    }

    if (this.getAccessToken && !headers.has("Authorization")) {
      const token = await this.getAccessToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    const method = (init.method ?? "GET").toUpperCase();
    const isStateChanging = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
    if ((includeCsrf || isStateChanging) && this.getCsrfToken && !headers.has("X-CSRF-Token")) {
      const csrf = this.getCsrfToken();
      if (csrf) {
        headers.set("X-CSRF-Token", csrf);
      }
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        credentials: init.credentials ?? this.credentials,
        headers,
        signal: init.signal ?? controller.signal,
      });

      if (response.status === 401 && !isRetry && !skipAuthRefresh && this.onUnauthorizedRefresh) {
        const refreshedToken = await this.runSingleFlightRefresh();
        if (refreshedToken) {
          const retryHeaders = new Headers(customHeaders);
          retryHeaders.set("Authorization", `Bearer ${refreshedToken}`);
          return this.executeRequest(path, { ...options, headers: retryHeaders }, true);
        }
      }

      const contentType = response.headers.get("content-type") ?? "";
      const isJson = contentType.includes("application/json");
      const payload: unknown = isJson ? await response.json() : await response.text();

      if (!response.ok) {
        const parsedError = apiErrorEnvelopeSchema.safeParse(payload);
        if (parsedError.success) {
          throw new ApiClientError({
            status: response.status,
            code: parsedError.data.error.code,
            message: parsedError.data.error.message,
            requestId: parsedError.data.error.request_id,
            details: parsedError.data.error.details,
          });
        }

        throw new ApiClientError({
          status: response.status,
          code: "HTTP_ERROR",
          message: `Request failed with status ${response.status}`,
        });
      }

      if (schema) {
        return schema.parse(payload);
      }

      return payload as T;
    } catch (error) {
      if (error instanceof ApiClientError) {
        throw error;
      }

      if (error instanceof Error && error.name === "AbortError") {
        throw new ApiClientError({
          status: 408,
          code: "REQUEST_TIMEOUT",
          message: `Request timed out after ${this.timeoutMs}ms`,
        });
      }

      throw new ApiClientError({
        status: 0,
        code: "NETWORK_ERROR",
        message: error instanceof Error ? error.message : "Unable to reach LifeOS API",
      });
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /* ------------------------------ Health -------------------------------- */

  public getHealth(): Promise<HealthResponse> {
    return this.request("/health", {
      method: "GET",
      schema: healthResponseSchema,
      skipAuthRefresh: true,
    });
  }

  public getDatabaseHealth(): Promise<DatabaseHealthResponse> {
    return this.request("/health/db", {
      method: "GET",
      schema: databaseHealthResponseSchema,
      skipAuthRefresh: true,
    });
  }

  public getReadiness(): Promise<ReadinessResponse> {
    return this.request("/health/ready", {
      method: "GET",
      schema: readinessResponseSchema,
      skipAuthRefresh: true,
    });
  }

  /* --------------------------- Authentication --------------------------- */

  public register(payload: RegisterRequest): Promise<AuthTokenResponse> {
    return this.request("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: authTokenResponseSchema,
      skipAuthRefresh: true,
    });
  }

  public login(payload: LoginRequest): Promise<AuthTokenResponse> {
    return this.request("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: authTokenResponseSchema,
      skipAuthRefresh: true,
    });
  }

  public refresh(payload?: RefreshRequest): Promise<AuthTokenResponse> {
    return this.request("/auth/refresh", {
      method: "POST",
      body: payload ? JSON.stringify(payload) : undefined,
      schema: authTokenResponseSchema,
      skipAuthRefresh: true,
      includeCsrf: true,
    });
  }

  public logout(payload?: LogoutRequest): Promise<MessageResponse> {
    return this.request("/auth/logout", {
      method: "POST",
      body: payload ? JSON.stringify(payload) : undefined,
      schema: messageResponseSchema,
      skipAuthRefresh: true,
      includeCsrf: true,
    });
  }

  public logoutAll(): Promise<MessageResponse> {
    return this.request("/auth/logout-all", {
      method: "POST",
      schema: messageResponseSchema,
      includeCsrf: true,
    });
  }

  public getMe(): Promise<CurrentAuthResponse> {
    return this.request("/auth/me", { method: "GET", schema: currentAuthResponseSchema });
  }

  public listSessions(): Promise<SessionListResponse> {
    return this.request("/auth/sessions", { method: "GET", schema: sessionListResponseSchema });
  }

  public revokeSession(sessionId: string): Promise<MessageResponse> {
    return this.request(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: "DELETE",
      schema: messageResponseSchema,
    });
  }

  /* ------------------------- Profile & Settings ------------------------- */

  public getUserProfile(): Promise<UserWithSettingsResponse> {
    return this.request("/users/me", { method: "GET", schema: userWithSettingsResponseSchema });
  }

  public updateUserProfile(payload: UpdateProfileRequest): Promise<UserProfile> {
    return this.request("/users/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: userProfileSchema,
    });
  }

  public getUserSettings(): Promise<UserSettings> {
    return this.request("/users/me/settings", { method: "GET", schema: userSettingsSchema });
  }

  public updateUserSettings(payload: UpdateUserSettingsRequest): Promise<UserSettings> {
    return this.request("/users/me/settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: userSettingsSchema,
    });
  }

  /* ---------------------- Phase 2: Categories & Tags -------------------- */

  public listCategories(): Promise<CategoryListResponse> {
    return this.request("/categories", { method: "GET", schema: categoryListResponseSchema });
  }

  public createCategory(payload: CategoryCreateRequest): Promise<Category> {
    return this.request("/categories", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: categorySchema,
    });
  }

  public updateCategory(categoryId: string, payload: CategoryUpdateRequest): Promise<Category> {
    return this.request(`/categories/${encodeURIComponent(categoryId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: categorySchema,
    });
  }

  public deleteCategory(categoryId: string): Promise<MessageResponse> {
    return this.request(`/categories/${encodeURIComponent(categoryId)}`, {
      method: "DELETE",
      schema: messageResponseSchema,
    });
  }

  public listTags(): Promise<TagListResponse> {
    return this.request("/tags", { method: "GET", schema: tagListResponseSchema });
  }

  public createTag(payload: TagCreateRequest): Promise<Tag> {
    return this.request("/tags", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: tagSchema,
    });
  }

  public updateTag(tagId: string, payload: TagUpdateRequest): Promise<Tag> {
    return this.request(`/tags/${encodeURIComponent(tagId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: tagSchema,
    });
  }

  public deleteTag(tagId: string): Promise<MessageResponse> {
    return this.request(`/tags/${encodeURIComponent(tagId)}`, {
      method: "DELETE",
      schema: messageResponseSchema,
    });
  }

  /* -------------------------- Phase 2: Projects ------------------------- */

  public listProjects(params?: {
    status?: ProjectStatus;
    include_archived?: boolean;
    search?: string;
    page?: number;
    page_size?: number;
  }): Promise<ProjectListResponse> {
    const qs = buildQueryString({ ...params });
    return this.request(`/projects${qs}`, { method: "GET", schema: projectListResponseSchema });
  }

  public getProject(projectId: string): Promise<Project> {
    return this.request(`/projects/${encodeURIComponent(projectId)}`, {
      method: "GET",
      schema: projectSchema,
    });
  }

  public createProject(payload: ProjectCreateRequest): Promise<Project> {
    return this.request("/projects", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: projectSchema,
    });
  }

  public updateProject(projectId: string, payload: ProjectUpdateRequest): Promise<Project> {
    return this.request(`/projects/${encodeURIComponent(projectId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: projectSchema,
    });
  }

  public archiveProject(projectId: string): Promise<Project> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/archive`, {
      method: "POST",
      schema: projectSchema,
    });
  }

  public unarchiveProject(projectId: string): Promise<Project> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/unarchive`, {
      method: "POST",
      schema: projectSchema,
    });
  }

  public deleteProject(projectId: string): Promise<MessageResponse> {
    return this.request(`/projects/${encodeURIComponent(projectId)}`, {
      method: "DELETE",
      schema: messageResponseSchema,
    });
  }

  public listProjectTasks(
    projectId: string,
    params?: { status?: TaskStatus; include_archived?: boolean; page?: number; page_size?: number },
  ): Promise<TaskListResponse> {
    const qs = buildQueryString({ ...params });
    return this.request(`/projects/${encodeURIComponent(projectId)}/tasks${qs}`, {
      method: "GET",
      schema: taskListResponseSchema,
    });
  }

  /* ---------------------- Phase 2: Tasks & Subtasks --------------------- */

  public listTasks(params?: TaskListQuery): Promise<TaskListResponse> {
    const qs = buildQueryString({ ...params });
    return this.request(`/tasks${qs}`, { method: "GET", schema: taskListResponseSchema });
  }

  public getTask(taskId: string): Promise<TaskDetail> {
    return this.request(`/tasks/${encodeURIComponent(taskId)}`, {
      method: "GET",
      schema: taskDetailSchema,
    });
  }

  public createTask(payload: TaskCreateRequest): Promise<Task> {
    return this.request("/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: taskSchema,
    });
  }

  public updateTask(taskId: string, payload: TaskUpdateRequest): Promise<Task> {
    return this.request(`/tasks/${encodeURIComponent(taskId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: taskSchema,
    });
  }

  public completeTask(taskId: string): Promise<Task> {
    return this.request(`/tasks/${encodeURIComponent(taskId)}/complete`, {
      method: "POST",
      schema: taskSchema,
    });
  }

  public reopenTask(taskId: string): Promise<Task> {
    return this.request(`/tasks/${encodeURIComponent(taskId)}/reopen`, {
      method: "POST",
      schema: taskSchema,
    });
  }

  public archiveTask(taskId: string): Promise<Task> {
    return this.request(`/tasks/${encodeURIComponent(taskId)}/archive`, {
      method: "POST",
      schema: taskSchema,
    });
  }

  public deleteTask(taskId: string): Promise<MessageResponse> {
    return this.request(`/tasks/${encodeURIComponent(taskId)}`, {
      method: "DELETE",
      schema: messageResponseSchema,
    });
  }

  public createSubtask(parentTaskId: string, payload: TaskCreateRequest): Promise<Task> {
    return this.request(`/tasks/${encodeURIComponent(parentTaskId)}/subtasks`, {
      method: "POST",
      body: JSON.stringify(payload),
      schema: taskSchema,
    });
  }

  public setTaskTags(taskId: string, tagIds: string[]): Promise<Task> {
    return this.request(`/tasks/${encodeURIComponent(taskId)}/tags`, {
      method: "PUT",
      body: JSON.stringify({ tag_ids: tagIds }),
      schema: taskSchema,
    });
  }

  /* -------------------------- Phase 2: Calendar ------------------------- */

  public listCalendarEvents(params?: {
    start_at?: string;
    end_at?: string;
    project_id?: string;
  }): Promise<CalendarEventListResponse> {
    const qs = buildQueryString({ ...params });
    return this.request(`/calendar/events${qs}`, {
      method: "GET",
      schema: calendarEventListResponseSchema,
    });
  }

  public getCalendarFeed(startAt: string, endAt: string): Promise<CalendarFeedResponse> {
    const qs = buildQueryString({ start_at: startAt, end_at: endAt });
    return this.request(`/calendar/feed${qs}`, {
      method: "GET",
      schema: calendarFeedResponseSchema,
    });
  }

  public createCalendarEvent(payload: CalendarEventCreateRequest): Promise<CalendarEvent> {
    return this.request("/calendar/events", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: calendarEventSchema,
    });
  }

  public updateCalendarEvent(
    eventId: string,
    payload: CalendarEventUpdateRequest,
  ): Promise<CalendarEvent> {
    return this.request(`/calendar/events/${encodeURIComponent(eventId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: calendarEventSchema,
    });
  }

  public deleteCalendarEvent(eventId: string): Promise<MessageResponse> {
    return this.request(`/calendar/events/${encodeURIComponent(eventId)}`, {
      method: "DELETE",
      schema: messageResponseSchema,
    });
  }

  /* ------------------------- Phase 2: Reminders ------------------------- */

  public listReminders(params?: {
    status?: ReminderStatus;
    task_id?: string;
    event_id?: string;
    upcoming_only?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<ReminderListResponse> {
    const qs = buildQueryString({ ...params });
    return this.request(`/reminders${qs}`, {
      method: "GET",
      schema: reminderListResponseSchema,
    });
  }

  public createReminder(payload: ReminderCreateRequest): Promise<Reminder> {
    return this.request("/reminders", {
      method: "POST",
      body: JSON.stringify(payload),
      schema: reminderSchema,
    });
  }

  public updateReminder(reminderId: string, payload: ReminderUpdateRequest): Promise<Reminder> {
    return this.request(`/reminders/${encodeURIComponent(reminderId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      schema: reminderSchema,
    });
  }

  public completeReminder(reminderId: string): Promise<Reminder> {
    return this.request(`/reminders/${encodeURIComponent(reminderId)}/complete`, {
      method: "POST",
      schema: reminderSchema,
    });
  }

  public dismissReminder(reminderId: string): Promise<Reminder> {
    return this.request(`/reminders/${encodeURIComponent(reminderId)}/dismiss`, {
      method: "POST",
      schema: reminderSchema,
    });
  }

  public deleteReminder(reminderId: string): Promise<MessageResponse> {
    return this.request(`/reminders/${encodeURIComponent(reminderId)}`, {
      method: "DELETE",
      schema: messageResponseSchema,
    });
  }

  /* ------------------------- Phase 2: Dashboard ------------------------- */

  public getDashboardSummary(): Promise<DashboardSummary> {
    return this.request("/dashboard/summary", {
      method: "GET",
      schema: dashboardSummarySchema,
    });
  }
}

export function createApiClient(config: ApiClientConfig): LifeOSApiClient {
  return new LifeOSApiClient(config);
}
