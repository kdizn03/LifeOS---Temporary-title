"use client";

import { ApiClientError } from "@lifeos/api-client";
import type { TaskPriority, TaskStatus } from "@lifeos/types";
import { ArrowLeft, Check, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  PriorityBadge,
  ReminderStatusBadge,
  TaskStatusBadge,
} from "@/components/productivity/priority-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useCategories,
  useProductivityMutations,
  useProjects,
  useTags,
  useTaskDetail,
} from "@/hooks/use-productivity";

function TaskDetailContent() {
  const params = useParams<{ taskId: string }>();
  const router = useRouter();
  const taskId = params.taskId;

  const taskQuery = useTaskDetail(taskId);
  const projectsQuery = useProjects();
  const categoriesQuery = useCategories();
  const tagsQuery = useTags();
  const mutations = useProductivityMutations();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [projectId, setProjectId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderAt, setReminderAt] = useState("");

  useEffect(() => {
    if (taskQuery.data) {
      setTitle(taskQuery.data.title);
      setDescription(taskQuery.data.description ?? "");
      setStatus(taskQuery.data.status);
      setPriority(taskQuery.data.priority);
      setProjectId(taskQuery.data.project_id ?? "");
      setCategoryId(taskQuery.data.category_id ?? "");
      setDueDate(taskQuery.data.due_date ? taskQuery.data.due_date.slice(0, 10) : "");
    }
  }, [taskQuery.data]);

  if (taskQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (taskQuery.isError || !taskQuery.data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Task not found</CardTitle>
          <CardDescription>This task may have been deleted or does not exist.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href="/tasks">Back to Tasks</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const task = taskQuery.data;
  const activeTagIds = new Set(task.tags.map((t) => t.id));

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    try {
      await mutations.updateTask.mutateAsync({
        id: task.id,
        payload: {
          title: title.trim(),
          description: description.trim() || null,
          status,
          priority,
          project_id: projectId || null,
          category_id: categoryId || null,
          due_date: dueDate ? new Date(`${dueDate}T12:00:00Z`).toISOString() : null,
        },
      });
      setNotice("Task saved.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to save task.");
    }
  };

  const handleToggleTag = (tagId: string) => {
    const next = new Set(activeTagIds);
    if (next.has(tagId)) next.delete(tagId);
    else next.add(tagId);
    mutations.setTaskTags.mutate({ taskId: task.id, tagIds: Array.from(next) });
  };

  const handleAddSubtask = async (e: FormEvent) => {
    e.preventDefault();
    if (!subtaskTitle.trim()) return;
    await mutations.createSubtask.mutateAsync({
      parentId: task.id,
      payload: { title: subtaskTitle.trim(), priority: "medium" },
    });
    setSubtaskTitle("");
  };

  const handleAddReminder = async (e: FormEvent) => {
    e.preventDefault();
    if (!reminderTitle.trim() || !reminderAt) return;
    await mutations.createReminder.mutateAsync({
      title: reminderTitle.trim(),
      remind_at: new Date(reminderAt).toISOString(),
      task_id: task.id,
    });
    setReminderTitle("");
    setReminderAt("");
  };

  const handleDeleteTask = async () => {
    await mutations.deleteTask.mutateAsync(task.id);
    router.replace("/tasks");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/tasks">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Tasks</span>
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <TaskStatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          <Button variant="outline" size="sm" onClick={() => void handleDeleteTask()}>
            <Trash2 className="h-4 w-4" />
            <span>Delete</span>
          </Button>
        </div>
      </div>

      {/* Main Editor */}
      <Card>
        <CardHeader>
          <CardTitle>Task Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
            {notice ? <p className="text-xs font-medium text-foreground">{notice}</p> : null}

            <div className="space-y-1.5">
              <Label htmlFor="detail-title">Title</Label>
              <Input id="detail-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="detail-desc">Description</Label>
              <textarea
                id="detail-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1.5">
                <Label htmlFor="detail-status">Status</Label>
                <select
                  id="detail-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-priority">Priority</Label>
                <select
                  id="detail-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-project">Project</Label>
                <select
                  id="detail-project"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="">None</option>
                  {projectsQuery.data?.items.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-category">Category</Label>
                <select
                  id="detail-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="">None</option>
                  {categoriesQuery.data?.items.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="detail-due">Due Date</Label>
                <Input
                  id="detail-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            {tagsQuery.data?.items.length ? (
              <div className="space-y-1.5">
                <Label>Tags</Label>
                <div className="flex flex-wrap gap-2">
                  {tagsQuery.data.items.map((tag) => {
                    const selected = activeTagIds.has(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => handleToggleTag(tag.id)}
                        className={`rounded-sm border px-2.5 py-1 text-xs font-medium ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground"
                        }`}
                      >
                        #{tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <Button type="submit" disabled={mutations.updateTask.isPending}>
              {mutations.updateTask.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Subtasks */}
      <Card>
        <CardHeader>
          <CardTitle>Subtasks ({task.subtasks.length})</CardTitle>
          <CardDescription>Break down work into concrete sub-steps.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={(e) => void handleAddSubtask(e)} className="flex gap-2">
            <Input
              placeholder="Add a subtask..."
              value={subtaskTitle}
              onChange={(e) => setSubtaskTitle(e.target.value)}
            />
            <Button type="submit" disabled={!subtaskTitle.trim() || mutations.createSubtask.isPending}>
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </Button>
          </form>

          <div className="space-y-2">
            {task.subtasks.length ? (
              task.subtasks.map((sub) => {
                const done = sub.status === "completed";
                return (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-2"
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          done
                            ? mutations.reopenTask.mutate(sub.id)
                            : mutations.completeTask.mutate(sub.id)
                        }
                        className={
                          done
                            ? "flex h-4 w-4 items-center justify-center rounded-sm bg-primary text-primary-foreground"
                            : "flex h-4 w-4 items-center justify-center rounded-sm border border-border bg-card"
                        }
                      >
                        {done ? <Check className="h-3 w-3" /> : null}
                      </button>
                      <span
                        className={
                          done ? "text-sm text-muted-foreground line-through" : "text-sm text-foreground"
                        }
                      >
                        {sub.title}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => mutations.deleteTask.mutate(sub.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-muted-foreground">No subtasks yet.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Linked Reminders */}
      <Card>
        <CardHeader>
          <CardTitle>Task Reminders ({task.reminders.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={(e) => void handleAddReminder(e)} className="grid gap-2 sm:grid-cols-3">
            <Input
              placeholder="Reminder note..."
              value={reminderTitle}
              onChange={(e) => setReminderTitle(e.target.value)}
            />
            <Input
              type="datetime-local"
              value={reminderAt}
              onChange={(e) => setReminderAt(e.target.value)}
            />
            <Button
              type="submit"
              disabled={!reminderTitle.trim() || !reminderAt || mutations.createReminder.isPending}
            >
              Add Reminder
            </Button>
          </form>

          <div className="space-y-2">
            {task.reminders.map((rem) => (
              <div
                key={rem.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">{rem.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(rem.remind_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <ReminderStatusBadge status={rem.status} />
                  {rem.status === "pending" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => mutations.completeReminder.mutate(rem.id)}
                    >
                      Done
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function TaskDetailPage() {
  return (
    <ProtectedRoute>
      <TaskDetailContent />
    </ProtectedRoute>
  );
}
