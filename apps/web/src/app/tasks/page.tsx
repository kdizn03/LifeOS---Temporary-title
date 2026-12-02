"use client";

import { ApiClientError } from "@lifeos/api-client";
import type { Task, TaskPriority, TaskSortBy, TaskStatus } from "@lifeos/types";
import { Check, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { PriorityBadge, TaskStatusBadge } from "@/components/productivity/priority-badge";
import { Badge } from "@/components/ui/badge";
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
  useTasks,
} from "@/hooks/use-productivity";

function TasksContent() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "">("");
  const [projectFilter, setProjectFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [sortBy, setSortBy] = useState<TaskSortBy>("created_at");

  // New task state
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [projectId, setProjectId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const tasksQuery = useTasks({
    search: search.trim() || undefined,
    status: statusFilter || undefined,
    priority: priorityFilter || undefined,
    project_id: projectFilter || undefined,
    category_id: categoryFilter || undefined,
    tag_id: tagFilter || undefined,
    root_only: true,
    sort_by: sortBy,
    sort_order: sortBy === "due_date" || sortBy === "title" ? "asc" : "desc",
  });
  const projectsQuery = useProjects();
  const categoriesQuery = useCategories();
  const tagsQuery = useTags();
  const mutations = useProductivityMutations();

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) return;
    try {
      await mutations.createTask.mutateAsync({
        title: title.trim(),
        priority,
        project_id: projectId || null,
        category_id: categoryId || null,
        due_date: dueDate ? new Date(`${dueDate}T12:00:00Z`).toISOString() : null,
      });
      setTitle("");
      setDueDate("");
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : "Failed to create task.");
    }
  };

  const handleToggle = (task: Task) => {
    if (task.status === "completed") {
      mutations.reopenTask.mutate(task.id);
    } else {
      mutations.completeTask.mutate(task.id);
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Tasks</h1>
          <p className="text-sm text-muted-foreground">
            Create, filter, prioritize, and organize tasks across projects, categories, and tags.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/settings/categories">Manage Categories &amp; Tags</Link>
        </Button>
      </section>

      {/* Create Task Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">New Task</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
              <div className="lg:col-span-2">
                <Label htmlFor="new-task-title" className="sr-only">
                  Task title
                </Label>
                <Input
                  id="new-task-title"
                  placeholder="What needs to get done?"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <select
                aria-label="New task priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
              >
                <option value="low">Low priority</option>
                <option value="medium">Medium priority</option>
                <option value="high">High priority</option>
                <option value="urgent">Urgent priority</option>
              </select>
              <select
                aria-label="New task project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
              >
                <option value="">No project</option>
                {projectsQuery.data?.items.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <Input
                aria-label="Due date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <select
                aria-label="New task category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
              >
                <option value="">No category</option>
                {categoriesQuery.data?.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={mutations.createTask.isPending || !title.trim()}>
                <Plus className="h-4 w-4" />
                <span>Add Task</span>
              </Button>
            </div>
            {formError ? <p className="text-xs text-destructive">{formError}</p> : null}
          </form>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TaskStatus | "")}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
          >
            <option value="">All statuses</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            aria-label="Filter priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | "")}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
          >
            <option value="">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            aria-label="Filter project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
          >
            <option value="">All projects</option>
            {projectsQuery.data?.items.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
          >
            <option value="">All categories</option>
            {categoriesQuery.data?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort tasks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TaskSortBy)}
            className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
          >
            <option value="created_at">Sort: Newest</option>
            <option value="due_date">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="title">Sort: Title</option>
          </select>
        </CardContent>
        {tagsQuery.data?.items.length ? (
          <CardContent className="flex flex-wrap items-center gap-2 pt-0">
            <span className="text-xs text-muted-foreground">Tag:</span>
            <button
              type="button"
              onClick={() => setTagFilter("")}
              className={`rounded-sm border px-2 py-0.5 text-xs ${
                tagFilter === "" ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"
              }`}
            >
              All
            </button>
            {tagsQuery.data.items.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() => setTagFilter(tagFilter === tag.id ? "" : tag.id)}
                className={`rounded-sm border px-2 py-0.5 text-xs ${
                  tagFilter === tag.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-foreground"
                }`}
              >
                {tag.name}
              </button>
            ))}
          </CardContent>
        ) : null}
      </Card>

      {/* Task List */}
      <Card>
        <CardHeader>
          <CardTitle>Task List</CardTitle>
          <CardDescription>{tasksQuery.data?.total ?? 0} matching root tasks</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {tasksQuery.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : tasksQuery.data?.items.length ? (
            tasksQuery.data.items.map((task) => {
              const completed = task.status === "completed";
              return (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background px-4 py-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggle(task)}
                      aria-label={completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
                      className={
                        completed
                          ? "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-primary text-primary-foreground"
                          : "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border border-border bg-card hover:border-primary"
                      }
                    >
                      {completed ? <Check className="h-3.5 w-3.5" /> : null}
                    </button>
                    <div className="min-w-0 space-y-1">
                      <Link
                        href={`/tasks/${task.id}`}
                        className={
                          completed
                            ? "block truncate text-sm font-medium text-muted-foreground line-through"
                            : "block truncate text-sm font-medium text-foreground hover:text-primary"
                        }
                      >
                        {task.title}
                      </Link>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {task.project ? <span>{task.project.name}</span> : null}
                        {task.category ? <Badge variant="outline">{task.category.name}</Badge> : null}
                        {task.due_date ? (
                          <span>Due {new Date(task.due_date).toLocaleDateString()}</span>
                        ) : null}
                        {task.subtask_count > 0 ? (
                          <span>
                            Subtasks: {task.completed_subtask_count}/{task.subtask_count}
                          </span>
                        ) : null}
                        {task.tags.map((t) => (
                          <Badge key={t.id} variant="secondary">
                            #{t.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <TaskStatusBadge status={task.status} />
                    <PriorityBadge priority={task.priority} />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${task.title}`}
                      onClick={() => mutations.deleteTask.mutate(task.id)}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-sm text-muted-foreground">
              No tasks match your filters. Create one above to get started.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function TasksPage() {
  return (
    <ProtectedRoute>
      <TasksContent />
    </ProtectedRoute>
  );
}
