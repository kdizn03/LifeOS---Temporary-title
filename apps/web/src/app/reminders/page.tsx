"use client";

import { ApiClientError } from "@lifeos/api-client";
import type { ReminderStatus } from "@lifeos/types";
import { Bell, Check, Plus, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { ReminderStatusBadge } from "@/components/productivity/priority-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useProductivityMutations, useReminders, useTasks } from "@/hooks/use-productivity";

function RemindersContent() {
  const [statusFilter, setStatusFilter] = useState<ReminderStatus | "">("");
  const [title, setTitle] = useState("");
  const [remindAt, setRemindAt] = useState("");
  const [taskId, setTaskId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const remindersQuery = useReminders({ status: statusFilter || undefined });
  const tasksQuery = useTasks({ page_size: 50 });
  const mutations = useProductivityMutations();

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !remindAt) {
      setError("Title and reminder date/time are required.");
      return;
    }
    try {
      await mutations.createReminder.mutateAsync({
        title: title.trim(),
        remind_at: new Date(remindAt).toISOString(),
        task_id: taskId || null,
      });
      setTitle("");
      setRemindAt("");
      setTaskId("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to create reminder.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Reminders</h1>
        <p className="text-sm text-muted-foreground">
          Create standalone or task-linked reminders and track pending, completed, or dismissed items.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">New Reminder</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreate(e)} className="grid gap-3 md:grid-cols-4">
            <Input
              placeholder="Reminder title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Input
              type="datetime-local"
              aria-label="Remind at"
              value={remindAt}
              onChange={(e) => setRemindAt(e.target.value)}
            />
            <select
              aria-label="Link task"
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
              className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="">No linked task</option>
              {tasksQuery.data?.items.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <Button type="submit" disabled={mutations.createReminder.isPending}>
              <Plus className="h-4 w-4" />
              <span>Add Reminder</span>
            </Button>
          </form>
          {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
        </CardContent>
      </Card>

      <div className="flex items-center gap-2">
        {(["", "pending", "completed", "dismissed"] as const).map((status) => (
          <Button
            key={status || "all"}
            variant={statusFilter === status ? "default" : "outline"}
            size="sm"
            onClick={() => setStatusFilter(status)}
            className="capitalize"
          >
            {status || "All"}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Reminder Queue</CardTitle>
          <CardDescription>{remindersQuery.data?.total ?? 0} reminders</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {remindersQuery.isPending ? (
            <Skeleton className="h-24 w-full" />
          ) : remindersQuery.data?.items.length ? (
            remindersQuery.data.items.map((rem) => (
              <div
                key={rem.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background px-4 py-3"
              >
                <div className="flex items-start gap-3">
                  <Bell className="mt-0.5 h-4 w-4 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{rem.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(rem.remind_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <ReminderStatusBadge status={rem.status} />
                  {rem.status === "pending" ? (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => mutations.completeReminder.mutate(rem.id)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Complete</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => mutations.dismissReminder.mutate(rem.id)}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Dismiss</span>
                      </Button>
                    </>
                  ) : null}
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete ${rem.title}`}
                    onClick={() => mutations.deleteReminder.mutate(rem.id)}
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No reminders in this view.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function RemindersPage() {
  return (
    <ProtectedRoute>
      <RemindersContent />
    </ProtectedRoute>
  );
}
