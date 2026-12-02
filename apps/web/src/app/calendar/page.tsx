"use client";

import { ApiClientError } from "@lifeos/api-client";
import type { CalendarEvent, Task } from "@lifeos/types";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useCalendarFeed,
  useProductivityMutations,
  useProjects,
} from "@/hooks/use-productivity";

type CalendarViewMode = "month" | "week" | "day";

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function addDays(date: Date, delta: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + delta);
  return d;
}

function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function computeRange(anchor: Date, mode: CalendarViewMode): { start: Date; end: Date; days: Date[] } {
  if (mode === "day") {
    const day = startOfDay(anchor);
    return { start: day, end: endOfDay(day), days: [day] };
  }
  if (mode === "week") {
    const dayOfWeek = anchor.getDay(); // 0=Sun
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const start = startOfDay(addDays(anchor, mondayOffset));
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const end = endOfDay(days[6]!);
    return { start, end, days };
  }
  // Month grid (Monday start, 35 or 42 cells)
  const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const firstDow = firstOfMonth.getDay();
  const lead = firstDow === 0 ? 6 : firstDow - 1;
  const gridStart = startOfDay(addDays(firstOfMonth, -lead));
  const days = Array.from({ length: 35 }, (_, i) => addDays(gridStart, i));
  const end = endOfDay(days[days.length - 1]!);
  return { start: gridStart, end, days };
}

function CalendarContent() {
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [anchor, setAnchor] = useState<Date>(() => startOfDay(new Date()));

  const [title, setTitle] = useState("");
  const [startInput, setStartInput] = useState("");
  const [endInput, setEndInput] = useState("");
  const [location, setLocation] = useState("");
  const [projectId, setProjectId] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const range = useMemo(() => computeRange(anchor, viewMode), [anchor, viewMode]);
  const feedQuery = useCalendarFeed(range.start.toISOString(), range.end.toISOString());
  const projectsQuery = useProjects();
  const mutations = useProductivityMutations();

  const shiftAnchor = (direction: -1 | 1) => {
    if (viewMode === "day") setAnchor((d) => addDays(d, direction));
    else if (viewMode === "week") setAnchor((d) => addDays(d, direction * 7));
    else setAnchor((d) => new Date(d.getFullYear(), d.getMonth() + direction, 1));
  };

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !startInput || !endInput) {
      setFormError("Title, start time, and end time are required.");
      return;
    }
    try {
      await mutations.createEvent.mutateAsync({
        title: title.trim(),
        start_at: new Date(startInput).toISOString(),
        end_at: new Date(endInput).toISOString(),
        all_day: allDay,
        location: location.trim() || null,
        project_id: projectId || null,
        color: "#632D40",
      });
      setTitle("");
      setLocation("");
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : "Failed to create event.");
    }
  };

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of feedQuery.data?.events ?? []) {
      const key = dateKey(new Date(ev.start_at));
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [feedQuery.data?.events]);

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of feedQuery.data?.tasks ?? []) {
      const ref = task.due_date ?? task.start_at;
      if (!ref) continue;
      const key = dateKey(new Date(ref));
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    }
    return map;
  }, [feedQuery.data?.tasks]);

  const headerLabel =
    viewMode === "month"
      ? anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" })
      : viewMode === "week"
        ? `${range.start.toLocaleDateString()} – ${range.end.toLocaleDateString()}`
        : anchor.toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Calendar</h1>
          <p className="text-sm text-muted-foreground">
            Schedule events alongside task due dates across Month, Week, and Day views.
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Event
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-champagne" /> Scheduled Task
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shiftAnchor(-1)} aria-label="Previous">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAnchor(startOfDay(new Date()))}>
            Today
          </Button>
          <Button variant="outline" size="icon" onClick={() => shiftAnchor(1)} aria-label="Next">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="ml-2 text-sm font-semibold text-foreground">{headerLabel}</span>
        </div>

        <div className="inline-flex rounded-md border border-border bg-card p-0.5">
          {(["month", "week", "day"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`rounded-sm px-3 py-1 text-xs font-medium capitalize ${
                viewMode === m
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Calendar Grid */}
      <Card>
        <CardContent className="pt-6">
          {feedQuery.isPending ? (
            <Skeleton className="h-80 w-full" />
          ) : (
            <div
              className={
                viewMode === "day"
                  ? "grid grid-cols-1 gap-3"
                  : "grid grid-cols-1 gap-2 sm:grid-cols-7"
              }
            >
              {range.days.map((day) => {
                const key = dateKey(day);
                const isToday = key === dateKey(new Date());
                const dayEvents = eventsByDay.get(key) ?? [];
                const dayTasks = tasksByDay.get(key) ?? [];

                return (
                  <div
                    key={key}
                    className={`min-h-[112px] rounded-md border p-2.5 ${
                      isToday ? "border-primary bg-card" : "border-border bg-background"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span
                        className={`text-xs font-semibold ${
                          isToday ? "text-primary" : "text-muted-foreground"
                        }`}
                      >
                        {day.toLocaleDateString(undefined, { weekday: "short", day: "numeric" })}
                      </span>
                      {isToday ? <Badge variant="default">Today</Badge> : null}
                    </div>

                    <div className="space-y-1.5">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-start justify-between gap-1 rounded-sm bg-primary px-2 py-1 text-[11px] text-primary-foreground"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{ev.title}</p>
                            {!ev.all_day ? (
                              <p className="text-[10px] opacity-80">
                                {new Date(ev.start_at).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </p>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${ev.title}`}
                            onClick={() => mutations.deleteEvent.mutate(ev.id)}
                            className="opacity-75 hover:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}

                      {dayTasks.map((task) => (
                        <Link
                          key={task.id}
                          href={`/tasks/${task.id}`}
                          className="block truncate rounded-sm border border-champagne/60 bg-champagne/25 px-2 py-1 text-[11px] font-medium text-foreground hover:bg-champagne/40"
                        >
                          {task.status === "completed" ? "✓ " : "• "}
                          {task.title}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Event Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Schedule Calendar Event</CardTitle>
          <CardDescription>Events are distinct from tasks and appear in Burgundy.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreateEvent(e)} className="space-y-3">
            {formError ? <p className="text-xs text-destructive">{formError}</p> : null}
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="ev-title">Event title</Label>
                <Input
                  id="ev-title"
                  placeholder="Weekly planning session"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ev-start">Start</Label>
                <Input
                  id="ev-start"
                  type="datetime-local"
                  value={startInput}
                  onChange={(e) => setStartInput(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ev-end">End</Label>
                <Input
                  id="ev-end"
                  type="datetime-local"
                  value={endInput}
                  onChange={(e) => setEndInput(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ev-location">Location (optional)</Label>
                <Input
                  id="ev-location"
                  placeholder="Home office / Zoom"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <select
                  aria-label="Event project"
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
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={allDay}
                    onChange={(e) => setAllDay(e.target.checked)}
                  />
                  <span>All-day event</span>
                </label>
              </div>
              <Button type="submit" disabled={mutations.createEvent.isPending}>
                <Plus className="h-4 w-4" />
                <span>Add Event</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function CalendarPage() {
  return (
    <ProtectedRoute>
      <CalendarContent />
    </ProtectedRoute>
  );
}
