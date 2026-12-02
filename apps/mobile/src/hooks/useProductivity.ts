import type {
  CalendarEventCreateRequest,
  ProjectCreateRequest,
  ReminderCreateRequest,
  ReminderStatus,
  TaskCreateRequest,
  TaskListQuery,
  TaskUpdateRequest,
} from "@lifeos/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/services/api";

export function useMobileDashboard() {
  return useQuery({
    queryKey: ["mobile-dashboard"],
    queryFn: () => apiClient.getDashboardSummary(),
  });
}

export function useMobileTasks(params?: TaskListQuery) {
  return useQuery({
    queryKey: ["mobile-tasks", params ?? {}],
    queryFn: () => apiClient.listTasks({ page: 1, page_size: 50, ...params }),
  });
}

export function useMobileTaskDetail(taskId: string) {
  return useQuery({
    queryKey: ["mobile-task", taskId],
    queryFn: () => apiClient.getTask(taskId),
    enabled: Boolean(taskId),
  });
}

export function useMobileProjects() {
  return useQuery({
    queryKey: ["mobile-projects"],
    queryFn: () => apiClient.listProjects({ page: 1, page_size: 50 }),
  });
}

export function useMobileProject(projectId: string) {
  return useQuery({
    queryKey: ["mobile-project", projectId],
    queryFn: () => apiClient.getProject(projectId),
    enabled: Boolean(projectId),
  });
}

export function useMobileProjectTasks(projectId: string) {
  return useQuery({
    queryKey: ["mobile-project-tasks", projectId],
    queryFn: () => apiClient.listProjectTasks(projectId, { page: 1, page_size: 100 }),
    enabled: Boolean(projectId),
  });
}

export function useMobileCalendarFeed(startAt: string, endAt: string) {
  return useQuery({
    queryKey: ["mobile-calendar-feed", startAt, endAt],
    queryFn: () => apiClient.getCalendarFeed(startAt, endAt),
    enabled: Boolean(startAt && endAt),
  });
}

export function useMobileReminders(status?: ReminderStatus) {
  return useQuery({
    queryKey: ["mobile-reminders", status ?? "all"],
    queryFn: () => apiClient.listReminders({ status, page: 1, page_size: 50 }),
  });
}

export function useMobileTags() {
  return useQuery({
    queryKey: ["mobile-tags"],
    queryFn: () => apiClient.listTags(),
  });
}

export function useMobileProductivityMutations() {
  const queryClient = useQueryClient();
  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["mobile-dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["mobile-tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["mobile-task"] });
    void queryClient.invalidateQueries({ queryKey: ["mobile-projects"] });
    void queryClient.invalidateQueries({ queryKey: ["mobile-project"] });
    void queryClient.invalidateQueries({ queryKey: ["mobile-project-tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["mobile-calendar-feed"] });
    void queryClient.invalidateQueries({ queryKey: ["mobile-reminders"] });
  };

  return {
    createTask: useMutation({
      mutationFn: (payload: TaskCreateRequest) => apiClient.createTask(payload),
      onSuccess: invalidateAll,
    }),
    updateTask: useMutation({
      mutationFn: ({ id, payload }: { id: string; payload: TaskUpdateRequest }) =>
        apiClient.updateTask(id, payload),
      onSuccess: invalidateAll,
    }),
    completeTask: useMutation({
      mutationFn: (id: string) => apiClient.completeTask(id),
      onSuccess: invalidateAll,
    }),
    reopenTask: useMutation({
      mutationFn: (id: string) => apiClient.reopenTask(id),
      onSuccess: invalidateAll,
    }),
    deleteTask: useMutation({
      mutationFn: (id: string) => apiClient.deleteTask(id),
      onSuccess: invalidateAll,
    }),
    createSubtask: useMutation({
      mutationFn: ({ parentId, payload }: { parentId: string; payload: TaskCreateRequest }) =>
        apiClient.createSubtask(parentId, payload),
      onSuccess: invalidateAll,
    }),
    setTaskTags: useMutation({
      mutationFn: ({ taskId, tagIds }: { taskId: string; tagIds: string[] }) =>
        apiClient.setTaskTags(taskId, tagIds),
      onSuccess: invalidateAll,
    }),
    createProject: useMutation({
      mutationFn: (payload: ProjectCreateRequest) => apiClient.createProject(payload),
      onSuccess: invalidateAll,
    }),
    archiveProject: useMutation({
      mutationFn: (id: string) => apiClient.archiveProject(id),
      onSuccess: invalidateAll,
    }),
    deleteProject: useMutation({
      mutationFn: (id: string) => apiClient.deleteProject(id),
      onSuccess: invalidateAll,
    }),
    createEvent: useMutation({
      mutationFn: (payload: CalendarEventCreateRequest) => apiClient.createCalendarEvent(payload),
      onSuccess: invalidateAll,
    }),
    deleteEvent: useMutation({
      mutationFn: (id: string) => apiClient.deleteCalendarEvent(id),
      onSuccess: invalidateAll,
    }),
    createReminder: useMutation({
      mutationFn: (payload: ReminderCreateRequest) => apiClient.createReminder(payload),
      onSuccess: invalidateAll,
    }),
    completeReminder: useMutation({
      mutationFn: (id: string) => apiClient.completeReminder(id),
      onSuccess: invalidateAll,
    }),
    dismissReminder: useMutation({
      mutationFn: (id: string) => apiClient.dismissReminder(id),
      onSuccess: invalidateAll,
    }),
    deleteReminder: useMutation({
      mutationFn: (id: string) => apiClient.deleteReminder(id),
      onSuccess: invalidateAll,
    }),
  };
}
