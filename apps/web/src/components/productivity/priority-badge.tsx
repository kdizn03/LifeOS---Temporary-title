import type { ProjectStatus, ReminderStatus, TaskPriority, TaskStatus } from "@lifeos/types";
import { Badge } from "@/components/ui/badge";

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const variant =
    priority === "urgent"
      ? "destructive"
      : priority === "high"
        ? "default"
        : priority === "medium"
          ? "champagne"
          : "outline";
  return <Badge variant={variant} className="capitalize">{priority}</Badge>;
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const variant =
    status === "completed"
      ? "sage"
      : status === "in_progress"
        ? "champagne"
        : status === "cancelled"
          ? "outline"
          : "secondary";
  return <Badge variant={variant}>{status.replace("_", " ")}</Badge>;
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const variant =
    status === "completed"
      ? "sage"
      : status === "active"
        ? "default"
        : status === "on_hold"
          ? "champagne"
          : "outline";
  return <Badge variant={variant}>{status.replace("_", " ")}</Badge>;
}

export function ReminderStatusBadge({ status }: { status: ReminderStatus }) {
  const variant =
    status === "completed" ? "sage" : status === "pending" ? "champagne" : "outline";
  return <Badge variant={variant} className="capitalize">{status}</Badge>;
}

export function ProgressBar({ percent, color }: { percent: number; color?: string }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-2 w-full overflow-hidden rounded-sm bg-muted">
      <div
        className="h-full rounded-sm transition-all"
        style={{
          width: `${clamped}%`,
          backgroundColor: color || "rgb(var(--primary))",
        }}
      />
    </div>
  );
}
