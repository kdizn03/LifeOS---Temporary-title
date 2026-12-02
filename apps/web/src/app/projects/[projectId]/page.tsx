"use client";

import type { ProjectStatus, TaskPriority } from "@lifeos/types";
import { ArrowLeft, Check, Plus } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import {
  PriorityBadge,
  ProgressBar,
  ProjectStatusBadge,
} from "@/components/productivity/priority-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useProductivityMutations,
  useProject,
  useProjectTasks,
} from "@/hooks/use-productivity";

function ProjectDetailContent() {
  const params = useParams<{ projectId: string }>();
  const projectId = params.projectId;

  const projectQuery = useProject(projectId);
  const tasksQuery = useProjectTasks(projectId);
  const mutations = useProductivityMutations();

  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");

  if (projectQuery.isPending) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Project not found</CardTitle>
        </CardHeader>
        <CardContent>
          <Button variant="outline" asChild>
            <Link href="/projects">Back to Projects</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const project = projectQuery.data;

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await mutations.createTask.mutateAsync({
      title: taskTitle.trim(),
      priority: taskPriority,
      project_id: project.id,
    });
    setTaskTitle("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/projects">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Projects</span>
          </Link>
        </Button>

        <select
          aria-label="Project status"
          value={project.status}
          onChange={(e) =>
            mutations.updateProject.mutate({
              id: project.id,
              payload: { status: e.target.value as ProjectStatus },
            })
          }
          className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
        >
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="h-4 w-4 rounded-sm" style={{ backgroundColor: project.color }} />
              <CardTitle className="text-xl">{project.name}</CardTitle>
            </div>
            <ProjectStatusBadge status={project.status} />
          </div>
          {project.description ? <CardDescription>{project.description}</CardDescription> : null}
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              {project.completed_tasks} of {project.total_tasks} tasks completed
            </span>
            <span>{project.progress_percent}%</span>
          </div>
          <ProgressBar percent={project.progress_percent} color={project.color} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Project Tasks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={(e) => void handleAddTask(e)} className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="Add a task to this project..."
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="flex-1"
            />
            <select
              aria-label="Task priority"
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
              className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <Button type="submit" disabled={!taskTitle.trim() || mutations.createTask.isPending}>
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </Button>
          </form>

          <div className="space-y-2">
            {tasksQuery.data?.items.length ? (
              tasksQuery.data.items.map((task) => {
                const done = task.status === "completed";
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          done
                            ? mutations.reopenTask.mutate(task.id)
                            : mutations.completeTask.mutate(task.id)
                        }
                        className={
                          done
                            ? "flex h-5 w-5 items-center justify-center rounded-sm bg-primary text-primary-foreground"
                            : "flex h-5 w-5 items-center justify-center rounded-sm border border-border bg-card"
                        }
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : null}
                      </button>
                      <Link
                        href={`/tasks/${task.id}`}
                        className={
                          done
                            ? "text-sm text-muted-foreground line-through"
                            : "text-sm font-medium text-foreground hover:text-primary"
                        }
                      >
                        {task.title}
                      </Link>
                    </div>
                    <PriorityBadge priority={task.priority} />
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-muted-foreground">No tasks in this project yet.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ProjectDetailPage() {
  return (
    <ProtectedRoute>
      <ProjectDetailContent />
    </ProtectedRoute>
  );
}
