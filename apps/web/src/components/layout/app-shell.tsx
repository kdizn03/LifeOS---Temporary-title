"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Bell,
  Calendar,
  CheckSquare,
  FolderKanban,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Settings,
  Tags,
  UserPlus,
  X,
} from "lucide-react";
import { appConfig } from "@/config/app";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useAuth } from "@/providers/auth-provider";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: ReactNode;
}

const UPCOMING_MODULES = appConfig.plannedModules.filter(
  (m) => m.id !== "tasks" && m.id !== "calendar" && m.id !== "reminders",
);

export function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      setMobileNavOpen(false);
      router.push("/login");
    } finally {
      setSigningOut(false);
    }
  };

  const navLinkClass = (active: boolean) =>
    cn(
      "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
      active
        ? "bg-sidebar-accent text-sidebar-foreground"
        : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
    );

  const isPrefix = (base: string) => pathname === base || pathname.startsWith(`${base}/`);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between border-b border-sidebar-border px-5 py-5">
        <Link href={isAuthenticated ? "/dashboard" : "/"} onClick={() => setMobileNavOpen(false)}>
          <p className="text-lg font-semibold tracking-tight text-sidebar-foreground">
            {appConfig.name}
          </p>
          <p className="text-xs text-sidebar-muted">{appConfig.tagline}</p>
        </Link>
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
        {isAuthenticated ? (
          <div className="mb-6 space-y-1">
            <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-sidebar-muted">
              Productivity
            </p>
            <Link
              href="/dashboard"
              onClick={() => setMobileNavOpen(false)}
              className={navLinkClass(pathname === "/dashboard")}
            >
              <LayoutDashboard className="h-4 w-4 text-champagne" aria-hidden="true" />
              <span>Dashboard</span>
            </Link>
            <Link
              href="/tasks"
              onClick={() => setMobileNavOpen(false)}
              className={navLinkClass(isPrefix("/tasks"))}
            >
              <CheckSquare className="h-4 w-4 text-champagne" aria-hidden="true" />
              <span>Tasks</span>
            </Link>
            <Link
              href="/projects"
              onClick={() => setMobileNavOpen(false)}
              className={navLinkClass(isPrefix("/projects"))}
            >
              <FolderKanban className="h-4 w-4 text-champagne" aria-hidden="true" />
              <span>Projects</span>
            </Link>
            <Link
              href="/calendar"
              onClick={() => setMobileNavOpen(false)}
              className={navLinkClass(pathname === "/calendar")}
            >
              <Calendar className="h-4 w-4 text-champagne" aria-hidden="true" />
              <span>Calendar</span>
            </Link>
            <Link
              href="/reminders"
              onClick={() => setMobileNavOpen(false)}
              className={navLinkClass(pathname === "/reminders")}
            >
              <Bell className="h-4 w-4 text-champagne" aria-hidden="true" />
              <span>Reminders</span>
            </Link>
          </div>
        ) : null}

        <div className="mb-6 space-y-1">
          <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-sidebar-muted">
            {isAuthenticated ? "Configuration" : "Workspace"}
          </p>
          <Link
            href="/"
            onClick={() => setMobileNavOpen(false)}
            className={navLinkClass(pathname === "/")}
          >
            <Layers className="h-4 w-4 text-champagne" aria-hidden="true" />
            <span>System Overview</span>
          </Link>

          {isAuthenticated ? (
            <>
              <Link
                href="/settings/categories"
                onClick={() => setMobileNavOpen(false)}
                className={navLinkClass(pathname === "/settings/categories")}
              >
                <Tags className="h-4 w-4 text-champagne" aria-hidden="true" />
                <span>Categories &amp; Tags</span>
              </Link>
              <Link
                href="/settings"
                onClick={() => setMobileNavOpen(false)}
                className={navLinkClass(pathname === "/settings")}
              >
                <Settings className="h-4 w-4 text-champagne" aria-hidden="true" />
                <span>Account &amp; Settings</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                onClick={() => setMobileNavOpen(false)}
                className={navLinkClass(pathname === "/login")}
              >
                <LogIn className="h-4 w-4 text-champagne" aria-hidden="true" />
                <span>Sign In</span>
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileNavOpen(false)}
                className={navLinkClass(pathname === "/register")}
              >
                <UserPlus className="h-4 w-4 text-champagne" aria-hidden="true" />
                <span>Create Account</span>
              </Link>
            </>
          )}
        </div>

        <div>
          <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-sidebar-muted">
            Upcoming Modules
          </p>
          <ul className="space-y-1">
            {UPCOMING_MODULES.map((mod) => (
              <li
                key={mod.id}
                className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-sidebar-foreground/65"
              >
                <span>{mod.label}</span>
                <span className="text-[11px] text-sidebar-muted">{mod.phase}</span>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="border-t border-sidebar-border px-4 py-4 text-xs text-sidebar-muted">
        {isAuthenticated && user ? (
          <div className="space-y-3">
            <div className="truncate">
              <p className="truncate font-medium text-sidebar-foreground">{user.full_name}</p>
              <p className="truncate text-[11px] text-sidebar-muted">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-sidebar-border bg-sidebar-accent px-3 py-1.5 text-xs font-medium text-sidebar-foreground transition-colors hover:bg-wine disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{signingOut ? "Signing out..." : "Sign out"}</span>
            </button>
          </div>
        ) : (
          <div>
            <p className="font-medium text-sidebar-foreground/90">{appConfig.phase}</p>
            <p className="mt-0.5 capitalize">Environment: {appConfig.environment}</p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-64 shrink-0 border-r border-border lg:block">
        {sidebarContent}
      </aside>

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
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground lg:hidden">
                {appConfig.name}
              </span>
              <span className="hidden text-sm font-medium text-muted-foreground lg:inline">
                {appConfig.phase}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated && user ? (
              <Link
                href="/settings"
                className="hidden text-xs font-medium text-muted-foreground hover:text-foreground sm:inline"
              >
                {user.full_name}
              </Link>
            ) : (
              <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
                <Link href="/login">Sign in</Link>
              </Button>
            )}
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
