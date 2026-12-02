"use client";

import { ApiClientError } from "@lifeos/api-client";
import type { ProjectStatus } from "@lifeos/types";
import { Archive, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { ProgressBar, ProjectStatusBadge } from "@/components/productivity/priority-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useProductivityMutations, useProjects } from "@/hooks/use-productivity";

const SWATCHES = ["#632D40", "#492634", "#D5B995", "#9BAA98", "#756C68"] as const;

function ProjectsContent() {
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "">("");
  const [includeArchived, setIncludeArchived] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<string>("#632D40");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const projectsQuery = useProjects({
    status: statusFilter || undefined,
    include_archived: includeArchived,
  });
  const mutations = useProductivityMutations();

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return;
    try {
      await mutations.createProject.mutateAsync({
        name: name.trim(),
        description: description.trim() || null,
        color,
        due_date: dueDate ? new Date(`${dueDate}T12:00:00Z`).toISOString() : null,
      });
      setName("");
      setDescription("");
      setDueDate("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to create project.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Projects</h1>
        <p className="text-sm text-muted-foreground">
          Group related tasks, track completion progress, and manage deadlines.
        </p>
      </div>

      {/* Create Project */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">New Project</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <Input
                placeholder="Project name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                placeholder="Short description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <Input
                type="date"
                aria-label="Project due date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Color:</span>
                {SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    onClick={() => setColor(hex)}
                    className={`h-6 w-6 rounded-sm border ${
                      color === hex ? "ring-2 ring-ring ring-offset-1" : "border-border"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <Button type="submit" disabled={!name.trim() || mutations.createProject.isPending}>
                <Plus className="h-4 w-4" />
                <span>Create Project</span>
              </Button>
            </div>
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </form>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          aria-label="Filter project status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | "")}
          className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </select>

        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
          />
          <span>Show archived</span>
        </label>
      </div>

      {/* Grid */}
      {projectsQuery.isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : projectsQuery.data?.items.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {projectsQuery.data.items.map((proj) => (
            <Card key={proj.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm"
                      style={{ backgroundColor: proj.color }}
                    />
                    <Link
                      href={`/projects/${proj.id}`}
                      className="text-base font-semibold text-foreground hover:text-primary"
                    >
                      {proj.name}
                    </Link>
                  </div>
                  <ProjectStatusBadge status={proj.status} />
                </div>
                {proj.description ? (
                  <CardDescription className="line-clamp-2">{proj.description}</CardDescription>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {proj.completed_tasks} of {proj.total_tasks} tasks done
                  </span>
                  <span>{proj.progress_percent}%</span>
                </div>
                <ProgressBar percent={proj.progress_percent} color={proj.color} />
                {proj.due_date ? (
                  <p className="pt-1 text-xs text-muted-foreground">
                    Due {new Date(proj.due_date).toLocaleDateString()}
                  </p>
                ) : null}
              </CardContent>
              <CardFooter className="flex items-center justify-between gap-2">
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/projects/${proj.id}`}>Open Project</Link>
                </Button>
                <div className="flex items-center gap-1">
                  {proj.archived_at ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => mutations.unarchiveProject.mutate(proj.id)}
                    >
                      Restore
                    </Button>
                  ) : (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Archive ${proj.name}`}
                      onClick={() => mutations.archiveProject.mutate(proj.id)}
                    >
                      <Archive className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete ${proj.name}`}
                    onClick={() => mutations.deleteProject.mutate(proj.id)}
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No projects found. Create your first project above.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <ProtectedRoute>
      <ProjectsContent />
    </ProtectedRoute>
  );
}
