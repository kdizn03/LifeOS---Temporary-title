"use client";

import type {
  CalendarEventCreateRequest,
  CalendarEventUpdateRequest,
  CategoryCreateRequest,
  CategoryUpdateRequest,
  ProjectCreateRequest,
  ProjectStatus,
  ProjectUpdateRequest,
  ReminderCreateRequest,
  ReminderStatus,
  TagCreateRequest,
  TagUpdateRequest,
  TaskCreateRequest,
  TaskListQuery,
  TaskUpdateRequest,
} from "@lifeos/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export const productivityKeys = {
  dashboard: ["dashboard-summary"] as const,
  categories: ["categories"] as const,
  tags: ["tags"] as const,
  projects: (params?: Record<string, unknown>) => ["projects", params ?? {}] as const,
  project: (id: string) => ["project", id] as const,
  projectTasks: (id: string) => ["project-tasks", id] as const,
  tasks: (params?: TaskListQuery) => ["tasks", params ?? {}] as const,
  task: (id: string) => ["task", id] as const,
  calendarFeed: (startAt: string, endAt: string) => ["calendar-feed", startAt, endAt] as const,
  reminders: (params?: Record<string, unknown>) => ["reminders", params ?? {}] as const,
};

export function useDashboardSummary() {
  return useQuery({
    queryKey: productivityKeys.dashboard,
    queryFn: () => apiClient.getDashboardSummary(),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: productivityKeys.categories,
    queryFn: () => apiClient.listCategories(),
  });
}

export function useTags() {
  return useQuery({
    queryKey: productivityKeys.tags,
    queryFn: () => apiClient.listTags(),
  });
}

export function useProjects(params?: {
  status?: ProjectStatus;
  include_archived?: boolean;
  search?: string;
}) {
  return useQuery({
    queryKey: productivityKeys.projects(params),
    queryFn: () => apiClient.listProjects({ ...params, page: 1, page_size: 50 }),
  });
}

export function useProject(projectId: string) {
  return useQuery({
    queryKey: productivityKeys.project(projectId),
    queryFn: () => apiClient.getProject(projectId),
    enabled: Boolean(projectId),
  });
}

export function useProjectTasks(projectId: string) {
  return useQuery({
    queryKey: productivityKeys.projectTasks(projectId),
    queryFn: () => apiClient.listProjectTasks(projectId, { page: 1, page_size: 100 }),
    enabled: Boolean(projectId),
  });
}

export function useTasks(params?: TaskListQuery) {
  return useQuery({
    queryKey: productivityKeys.tasks(params),
    queryFn: () => apiClient.listTasks({ page: 1, page_size: 50, ...params }),
  });
}

export function useTaskDetail(taskId: string) {
  return useQuery({
    queryKey: productivityKeys.task(taskId),
    queryFn: () => apiClient.getTask(taskId),
    enabled: Boolean(taskId),
  });
}

export function useCalendarFeed(startAt: string, endAt: string) {
  return useQuery({
    queryKey: productivityKeys.calendarFeed(startAt, endAt),
    queryFn: () => apiClient.getCalendarFeed(startAt, endAt),
    enabled: Boolean(startAt && endAt),
  });
}

export function useReminders(params?: { status?: ReminderStatus; upcoming_only?: boolean }) {
  return useQuery({
    queryKey: productivityKeys.reminders(params),
    queryFn: () => apiClient.listReminders({ ...params, page: 1, page_size: 50 }),
  });
}

export function useProductivityMutations() {
  const queryClient = useQueryClient();

  const invalidateCore = () => {
    void queryClient.invalidateQueries({ queryKey: productivityKeys.dashboard });
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["task"] });
    void queryClient.invalidateQueries({ queryKey: ["projects"] });
    void queryClient.invalidateQueries({ queryKey: ["project"] });
    void queryClient.invalidateQueries({ queryKey: ["project-tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["calendar-feed"] });
    void queryClient.invalidateQueries({ queryKey: ["reminders"] });
  };

  return {
    createTask: useMutation({
      mutationFn: (payload: TaskCreateRequest) => apiClient.createTask(payload),
      onSuccess: invalidateCore,
    }),
    updateTask: useMutation({
      mutationFn: ({ id, payload }: { id: string; payload: TaskUpdateRequest }) =>
        apiClient.updateTask(id, payload),
      onSuccess: invalidateCore,
    }),
    completeTask: useMutation({
      mutationFn: (id: string) => apiClient.completeTask(id),
      onSuccess: invalidateCore,
    }),
    reopenTask: useMutation({
      mutationFn: (id: string) => apiClient.reopenTask(id),
      onSuccess: invalidateCore,
    }),
    deleteTask: useMutation({
      mutationFn: (id: string) => apiClient.deleteTask(id),
      onSuccess: invalidateCore,
    }),
    createSubtask: useMutation({
      mutationFn: ({ parentId, payload }: { parentId: string; payload: TaskCreateRequest }) =>
        apiClient.createSubtask(parentId, payload),
      onSuccess: invalidateCore,
    }),
    setTaskTags: useMutation({
      mutationFn: ({ taskId, tagIds }: { taskId: string; tagIds: string[] }) =>
        apiClient.setTaskTags(taskId, tagIds),
      onSuccess: invalidateCore,
    }),
    createProject: useMutation({
      mutationFn: (payload: ProjectCreateRequest) => apiClient.createProject(payload),
      onSuccess: invalidateCore,
    }),
    updateProject: useMutation({
      mutationFn: ({ id, payload }: { id: string; payload: ProjectUpdateRequest }) =>
        apiClient.updateProject(id, payload),
      onSuccess: invalidateCore,
    }),
    archiveProject: useMutation({
      mutationFn: (id: string) => apiClient.archiveProject(id),
      onSuccess: invalidateCore,
    }),
    unarchiveProject: useMutation({
      mutationFn: (id: string) => apiClient.unarchiveProject(id),
      onSuccess: invalidateCore,
    }),
    deleteProject: useMutation({
      mutationFn: (id: string) => apiClient.deleteProject(id),
      onSuccess: invalidateCore,
    }),
    createCategory: useMutation({
      mutationFn: (payload: CategoryCreateRequest) => apiClient.createCategory(payload),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: productivityKeys.categories });
      },
    }),
    updateCategory: useMutation({
      mutationFn: ({ id, payload }: { id: string; payload: CategoryUpdateRequest }) =>
        apiClient.updateCategory(id, payload),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: productivityKeys.categories });
        invalidateCore();
      },
    }),
    deleteCategory: useMutation({
      mutationFn: (id: string) => apiClient.deleteCategory(id),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: productivityKeys.categories });
        invalidateCore();
      },
    }),
    createTag: useMutation({
      mutationFn: (payload: TagCreateRequest) => apiClient.createTag(payload),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: productivityKeys.tags });
      },
    }),
    updateTag: useMutation({
      mutationFn: ({ id, payload }: { id: string; payload: TagUpdateRequest }) =>
        apiClient.updateTag(id, payload),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: productivityKeys.tags });
        invalidateCore();
      },
    }),
    deleteTag: useMutation({
      mutationFn: (id: string) => apiClient.deleteTag(id),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: productivityKeys.tags });
        invalidateCore();
      },
    }),
    createEvent: useMutation({
      mutationFn: (payload: CalendarEventCreateRequest) => apiClient.createCalendarEvent(payload),
      onSuccess: invalidateCore,
    }),
    updateEvent: useMutation({
      mutationFn: ({ id, payload }: { id: string; payload: CalendarEventUpdateRequest }) =>
        apiClient.updateCalendarEvent(id, payload),
      onSuccess: invalidateCore,
    }),
    deleteEvent: useMutation({
      mutationFn: (id: string) => apiClient.deleteCalendarEvent(id),
      onSuccess: invalidateCore,
    }),
    createReminder: useMutation({
      mutationFn: (payload: ReminderCreateRequest) => apiClient.createReminder(payload),
      onSuccess: invalidateCore,
    }),
    completeReminder: useMutation({
      mutationFn: (id: string) => apiClient.completeReminder(id),
      onSuccess: invalidateCore,
    }),
    dismissReminder: useMutation({
      mutationFn: (id: string) => apiClient.dismissReminder(id),
      onSuccess: invalidateCore,
    }),
    deleteReminder: useMutation({
      mutationFn: (id: string) => apiClient.deleteReminder(id),
      onSuccess: invalidateCore,
    }),
  };
}
