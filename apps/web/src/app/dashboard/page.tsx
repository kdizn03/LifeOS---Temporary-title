"use client";

import { ApiClientError } from "@lifeos/api-client";
import type { Task, TaskPriority } from "@lifeos/types";
import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  PriorityBadge,
  ProgressBar,
  ProjectStatusBadge,
} from "@/components/productivity/priority-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardSummary, useProductivityMutations } from "@/hooks/use-productivity";
import { useAuth } from "@/providers/auth-provider";

function TaskQuickRow({
  task,
  onToggle,
}: {
  task: Task;
  onToggle: (task: Task) => void;
}) {
  const completed = task.status === "completed";
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={() => onToggle(task)}
          aria-label={completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
          className={
            completed
              ? "flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-primary text-primary-foreground"
              : "flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border border-border bg-card hover:border-primary"
          }
        >
          {completed ? <Check className="h-3.5 w-3.5" /> : null}
        </button>
        <div className="min-w-0">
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
          <p className="text-xs text-muted-foreground">
            {task.project ? `${task.project.name} · ` : ""}
            {task.due_date ? `Due ${new Date(task.due_date).toLocaleDateString()}` : "No due date"}
          </p>
        </div>
      </div>
      <PriorityBadge priority={task.priority} />
    </div>
  );
}

function DashboardContent() {
  const { user } = useAuth();
  const summaryQuery = useDashboardSummary();
  const mutations = useProductivityMutations();

  const [quickTitle, setQuickTitle] = useState("");
  const [quickPriority, setQuickPriority] = useState<TaskPriority>("medium");
  const [quickError, setQuickError] = useState<string | null>(null);

  const handleQuickCreate = async (e: FormEvent) => {
    e.preventDefault();
    setQuickError(null);
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    try {
      const todayIso = new Date().toISOString();
      await mutations.createTask.mutateAsync({
        title: trimmed,
        priority: quickPriority,
        due_date: todayIso,
      });
      setQuickTitle("");
    } catch (err) {
      setQuickError(err instanceof ApiClientError ? err.message : "Could not create task.");
    }
  };

  const handleToggle = (task: Task) => {
    if (task.status === "completed") {
      mutations.reopenTask.mutate(task.id);
    } else {
      mutations.completeTask.mutate(task.id);
    }
  };

  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (summaryQuery.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (summaryQuery.isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Unable to load dashboard</CardTitle>
          <CardDescription>{summaryQuery.error.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => void summaryQuery.refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const data = summaryQuery.data;

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {todayFormatted}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Welcome back, {user?.full_name.split(" ")[0] ?? "there"}
          </h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/calendar">Calendar</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/tasks">All Tasks</Link>
          </Button>
        </div>
      </section>

      {/* Quick Task Creation */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Quick Add Task (Due Today)</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleQuickCreate(e)} className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="Capture a task for today..."
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              className="flex-1"
            />
            <select
              aria-label="Priority"
              value={quickPriority}
              onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
              className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <Button type="submit" disabled={mutations.createTask.isPending || !quickTitle.trim()}>
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </Button>
          </form>
          {quickError ? <p className="mt-2 text-xs text-destructive">{quickError}</p> : null}
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completion Progress</CardDescription>
            <CardTitle className="text-2xl">{data.stats.completion_rate}%</CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressBar percent={data.stats.completion_rate} />
            <p className="mt-2 text-xs text-muted-foreground">
              {data.stats.completed_tasks} of {data.stats.total_tasks} tasks completed
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Due Today</CardDescription>
            <CardTitle className="text-2xl">{data.stats.due_today_tasks}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Scheduled for {data.today_date}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Overdue</CardDescription>
            <CardTitle className="text-2xl text-destructive">{data.stats.overdue_tasks}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Active tasks past due</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>In Progress</CardDescription>
            <CardTitle className="text-2xl">{data.stats.in_progress_tasks}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">{data.stats.todo_tasks} still in To Do</p>
          </CardContent>
        </Card>
      </section>

      {/* Tasks & Projects Columns */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Today & Overdue */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Tasks Due Today</CardTitle>
              <CardDescription>{data.today_tasks.length} items</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.today_tasks.length ? (
                data.today_tasks.map((task) => (
                  <TaskQuickRow key={task.id} task={task} onToggle={handleToggle} />
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No tasks scheduled for today.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Overdue Tasks</CardTitle>
              <CardDescription>Needs attention</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.overdue_tasks.length ? (
                data.overdue_tasks.map((task) => (
                  <TaskQuickRow key={task.id} task={task} onToggle={handleToggle} />
                ))
              ) : (
                <p className="text-sm text-muted-foreground">All caught up — nothing overdue.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Upcoming, Projects & Reminders */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Project Progress</CardTitle>
                <CardDescription>Active projects</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/projects">View all</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.project_progress.length ? (
                data.project_progress.map((proj) => (
                  <div key={proj.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/projects/${proj.id}`}
                        className="truncate text-sm font-medium text-foreground hover:text-primary"
                      >
                        {proj.name}
                      </Link>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {proj.completed_tasks}/{proj.total_tasks} ({proj.progress_percent}%)
                        </span>
                        <ProjectStatusBadge status={proj.status} />
                      </div>
                    </div>
                    <ProgressBar percent={proj.progress_percent} color={proj.color} />
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No active projects yet.{" "}
                  <Link href="/projects" className="font-medium text-primary hover:underline">
                    Create a project
                  </Link>
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming Tasks (Next 7 Days)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.upcoming_tasks.length ? (
                data.upcoming_tasks.map((task) => (
                  <TaskQuickRow key={task.id} task={task} onToggle={handleToggle} />
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No upcoming tasks in the next 7 days.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle>Upcoming Reminders</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/reminders">Manage</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.upcoming_reminders.length ? (
                data.upcoming_reminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-foreground">{rem.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(rem.remind_at).toLocaleString()}
                      </p>
                    </div>
                    <Badge variant="champagne">Pending</Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No pending reminders.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}
