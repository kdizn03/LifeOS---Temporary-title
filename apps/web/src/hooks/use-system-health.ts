"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export const healthQueryKeys = {
  all: ["system-health"] as const,
  liveness: () => [...healthQueryKeys.all, "liveness"] as const,
  database: () => [...healthQueryKeys.all, "database"] as const,
  readiness: () => [...healthQueryKeys.all, "readiness"] as const,
};

export function useApiHealth() {
  return useQuery({
    queryKey: healthQueryKeys.liveness(),
    queryFn: () => apiClient.getHealth(),
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useDatabaseHealth() {
  return useQuery({
    queryKey: healthQueryKeys.database(),
    queryFn: () => apiClient.getDatabaseHealth(),
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useReadinessHealth() {
  return useQuery({
    queryKey: healthQueryKeys.readiness(),
    queryFn: () => apiClient.getReadiness(),
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
