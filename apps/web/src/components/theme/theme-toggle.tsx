"use client";

import type { ThemeMode } from "@lifeos/types";
import { Monitor, Moon, Sun } from "lucide-react";
import { useOptionalAuth } from "@/providers/auth-provider";
import { useTheme } from "@/providers/theme-provider";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemeToggle() {
  const { mode, setMode } = useTheme();
  const auth = useOptionalAuth();

  const handleSelect = (nextMode: ThemeMode) => {
    setMode(nextMode);
    if (auth?.isAuthenticated) {
      void auth.updateSettings({ theme_mode: nextMode }).catch(() => {
        // Keep local preference if background sync fails transiently
      });
    }
  };

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center rounded-md border border-border bg-card p-0.5 shadow-subtle"
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = mode === value;
        return (
          <button
            key={value}
            type="button"
            onClick={() => handleSelect(value)}
            aria-pressed={active}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
