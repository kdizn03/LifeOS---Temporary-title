"use client";

import { useState, type ReactNode } from "react";
import { Layers, Menu, X } from "lucide-react";
import { appConfig } from "@/config/app";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between border-b border-sidebar-border px-5 py-5">
        <div>
          <p className="text-lg font-semibold tracking-tight text-sidebar-foreground">
            {appConfig.name}
          </p>
          <p className="text-xs text-sidebar-muted">{appConfig.tagline}</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="rounded-md p-1 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-5">
        <div className="mb-6">
          <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-sidebar-muted">
            Active Foundation
          </p>
          <div className="flex items-center gap-2.5 rounded-md bg-sidebar-accent px-3 py-2 text-sm font-medium text-sidebar-foreground">
            <Layers className="h-4 w-4 text-champagne" aria-hidden="true" />
            <span>System Overview</span>
          </div>
        </div>

        <div>
          <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-sidebar-muted">
            Planned Modules
          </p>
          <ul className="space-y-1">
            {appConfig.plannedModules.map((mod) => (
              <li
                key={mod.id}
                className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-sidebar-foreground/70"
              >
                <span>{mod.label}</span>
                <span className="text-[11px] text-sidebar-muted">{mod.phase}</span>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="border-t border-sidebar-border px-5 py-4 text-xs text-sidebar-muted">
        <p className="font-medium text-sidebar-foreground/90">{appConfig.phase}</p>
        <p className="mt-0.5 capitalize">Environment: {appConfig.environment}</p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-foreground/30"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-card">{sidebarContent}</aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className={cn("flex items-center gap-2")}>
              <span className="text-sm font-semibold text-foreground lg:hidden">
                {appConfig.name}
              </span>
              <span className="hidden text-sm font-medium text-muted-foreground lg:inline">
                {appConfig.phase}
              </span>
            </div>
          </div>

          <ThemeToggle />
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
