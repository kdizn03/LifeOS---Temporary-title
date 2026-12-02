"use client";

import { formatLatency } from "@lifeos/shared";
import { RefreshCw } from "lucide-react";
import { useApiHealth, useReadinessHealth } from "@/hooks/use-system-health";
import { appConfig } from "@/config/app";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

export function SystemHealthCard() {
  const healthQuery = useApiHealth();
  const readinessQuery = useReadinessHealth();

  const isRefreshing = healthQuery.isFetching || readinessQuery.isFetching;

  const handleRefresh = () => {
    void healthQuery.refetch();
    void readinessQuery.refetch();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Backend & Infrastructure Connectivity</CardTitle>
          <CardDescription className="mt-1">
            Live checks against <code className="font-mono text-xs">{appConfig.apiBaseUrl}/api/v1</code>
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-label="Refresh health status"
        >
          <RefreshCw className={isRefreshing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
          <span>Refresh</span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {/* FastAPI Liveness */}
          <div className="rounded-md border border-border bg-background p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                API Server
              </span>
              {healthQuery.isPending ? (
                <Skeleton className="h-5 w-16" />
              ) : healthQuery.isSuccess ? (
                <Badge variant="sage">Online</Badge>
              ) : (
                <Badge variant="destructive">Offline</Badge>
              )}
            </div>
            <p className="mt-2 text-sm font-medium text-foreground">
              {healthQuery.isSuccess
                ? `${healthQuery.data.service} v${healthQuery.data.version}`
                : healthQuery.isError
                  ? "API unreachable"
                  : "Checking..."}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {healthQuery.isSuccess
                ? `AI module: ${healthQuery.data.ai_enabled ? "Enabled" : "Disabled (core unaffected)"}`
                : "Start FastAPI backend to verify"}
            </p>
          </div>

          {/* PostgreSQL */}
          <div className="rounded-md border border-border bg-background p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                PostgreSQL
              </span>
              {readinessQuery.isPending ? (
                <Skeleton className="h-5 w-20" />
              ) : readinessQuery.data?.database.status === "connected" ? (
                <Badge variant="sage">Connected</Badge>
              ) : (
                <Badge variant="destructive">Unavailable</Badge>
              )}
            </div>
            <p className="mt-2 text-sm font-medium text-foreground">
              {readinessQuery.data?.database.status === "connected"
                ? `Latency: ${formatLatency(readinessQuery.data.database.latency_ms)}`
                : "Not connected"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">SQLAlchemy 2 + Alembic</p>
          </div>

          {/* Redis */}
          <div className="rounded-md border border-border bg-background p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Redis
              </span>
              {readinessQuery.isPending ? (
                <Skeleton className="h-5 w-20" />
              ) : readinessQuery.data?.redis.status === "connected" ? (
                <Badge variant="sage">Connected</Badge>
              ) : (
                <Badge variant="destructive">Unavailable</Badge>
              )}
            </div>
            <p className="mt-2 text-sm font-medium text-foreground">
              {readinessQuery.data?.redis.status === "connected"
                ? `Latency: ${formatLatency(readinessQuery.data.redis.latency_ms)}`
                : "Not connected"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Cache & Celery broker</p>
          </div>
        </div>

        <Separator />

        <p className="text-xs text-muted-foreground">
          Phase 0 scope note: Authentication, tasks, calendar, finance, notes, documents, and AI
          assistant workflows are intentionally deferred to Phases 1–7.
        </p>
      </CardContent>
    </Card>
  );
}
