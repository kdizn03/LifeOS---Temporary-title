"use client";

import { ApiClientError } from "@lifeos/api-client";
import {
  updateProfileSchema,
  updateUserSettingsSchema,
  type UpdateProfileFormValues,
  type UpdateUserSettingsFormValues,
} from "@lifeos/schemas";
import type { ThemeMode } from "@lifeos/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { Badge } from "@/components/ui/badge";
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
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient } from "@/lib/api-client";
import { useValidatedForm } from "@/lib/forms";
import { useAuth } from "@/providers/auth-provider";

function AccountSettingsContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, settings, updateProfile, updateSettings, logoutAll } = useAuth();

  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [settingsNotice, setSettingsNotice] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const profileForm = useValidatedForm<UpdateProfileFormValues>(updateProfileSchema, {
    defaultValues: {
      full_name: user?.full_name ?? "",
      avatar_url: user?.avatar_url ?? "",
    },
  });

  const settingsForm = useValidatedForm<UpdateUserSettingsFormValues>(updateUserSettingsSchema, {
    defaultValues: {
      theme_mode: settings?.theme_mode ?? "light",
      timezone: settings?.timezone ?? "UTC",
      locale: settings?.locale ?? "en-US",
      week_starts_on: settings?.week_starts_on ?? 1,
      email_notifications_enabled: settings?.email_notifications_enabled ?? true,
      push_notifications_enabled: settings?.push_notifications_enabled ?? true,
    },
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({
        full_name: user.full_name,
        avatar_url: user.avatar_url ?? "",
      });
    }
  }, [user, profileForm]);

  useEffect(() => {
    if (settings) {
      settingsForm.reset({
        theme_mode: settings.theme_mode,
        timezone: settings.timezone,
        locale: settings.locale,
        week_starts_on: settings.week_starts_on,
        email_notifications_enabled: settings.email_notifications_enabled,
        push_notifications_enabled: settings.push_notifications_enabled,
      });
    }
  }, [settings, settingsForm]);

  const sessionsQuery = useQuery({
    queryKey: ["auth-sessions"],
    queryFn: () => apiClient.listSessions(),
  });

  const onSaveProfile = async (values: UpdateProfileFormValues) => {
    setProfileNotice(null);
    setProfileError(null);
    try {
      await updateProfile({
        full_name: values.full_name,
        avatar_url: values.avatar_url ? values.avatar_url : null,
      });
      setProfileNotice("Profile updated.");
    } catch (error) {
      setProfileError(error instanceof ApiClientError ? error.message : "Failed to update profile.");
    }
  };

  const onSaveSettings = async (values: UpdateUserSettingsFormValues) => {
    setSettingsNotice(null);
    setSettingsError(null);
    try {
      await updateSettings(values);
      setSettingsNotice("Preferences saved and synced.");
    } catch (error) {
      setSettingsError(
        error instanceof ApiClientError ? error.message : "Failed to save preferences.",
      );
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setSessionError(null);
    setRevokingId(sessionId);
    try {
      await apiClient.revokeSession(sessionId);
      await queryClient.invalidateQueries({ queryKey: ["auth-sessions"] });
    } catch (error) {
      setSessionError(error instanceof ApiClientError ? error.message : "Could not revoke session.");
    } finally {
      setRevokingId(null);
    }
  };

  const handleLogoutAll = async () => {
    await logoutAll();
    router.replace("/login");
  };

  return (
    <div className="space-y-8">
      <section className="space-y-1">
        <Badge variant="champagne">Authenticated Account</Badge>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Account &amp; Preferences
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your LifeOS profile, Burgundy Luxe theme preferences, and active sessions.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Card */}
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Signed in as {user?.email}</CardDescription>
          </CardHeader>
          <form onSubmit={profileForm.handleSubmit(onSaveProfile)} noValidate>
            <CardContent className="space-y-4">
              {profileError ? (
                <p role="alert" className="text-xs text-destructive">
                  {profileError}
                </p>
              ) : null}
              {profileNotice ? (
                <p className="text-xs font-medium text-foreground">{profileNotice}</p>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="profile-full-name">Full name</Label>
                <Input id="profile-full-name" {...profileForm.register("full_name")} />
                {profileForm.formState.errors.full_name ? (
                  <p className="text-xs text-destructive">
                    {profileForm.formState.errors.full_name.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-avatar-url">Avatar URL (optional)</Label>
                <Input
                  id="profile-avatar-url"
                  placeholder="https://example.com/avatar.png"
                  {...profileForm.register("avatar_url")}
                />
                {profileForm.formState.errors.avatar_url ? (
                  <p className="text-xs text-destructive">
                    {profileForm.formState.errors.avatar_url.message}
                  </p>
                ) : null}
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit" disabled={profileForm.formState.isSubmitting}>
                {profileForm.formState.isSubmitting ? "Saving..." : "Save profile"}
              </Button>
            </CardFooter>
          </form>
        </Card>

        {/* Preferences Card */}
        <Card>
          <CardHeader>
            <CardTitle>Preferences</CardTitle>
            <CardDescription>Synced across Web, iOS, and Android.</CardDescription>
          </CardHeader>
          <form onSubmit={settingsForm.handleSubmit(onSaveSettings)} noValidate>
            <CardContent className="space-y-4">
              {settingsError ? (
                <p role="alert" className="text-xs text-destructive">
                  {settingsError}
                </p>
              ) : null}
              {settingsNotice ? (
                <p className="text-xs font-medium text-foreground">{settingsNotice}</p>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="settings-theme">Theme mode</Label>
                <select
                  id="settings-theme"
                  className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm text-foreground"
                  value={settingsForm.watch("theme_mode") ?? "light"}
                  onChange={(e) =>
                    settingsForm.setValue("theme_mode", e.target.value as ThemeMode, {
                      shouldDirty: true,
                    })
                  }
                >
                  <option value="light">Light (Default)</option>
                  <option value="dark">Dark</option>
                  <option value="system">System</option>
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="settings-timezone">Timezone</Label>
                  <Input id="settings-timezone" {...settingsForm.register("timezone")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="settings-locale">Locale</Label>
                  <Input id="settings-locale" {...settingsForm.register("locale")} />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    {...settingsForm.register("email_notifications_enabled")}
                  />
                  <span>Email notifications</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    {...settingsForm.register("push_notifications_enabled")}
                  />
                  <span>Push notifications</span>
                </label>
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit" disabled={settingsForm.formState.isSubmitting}>
                {settingsForm.formState.isSubmitting ? "Saving..." : "Save preferences"}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>

      {/* Active Sessions Card */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle>Active Sessions</CardTitle>
            <CardDescription>
              Manage signed-in devices. Revoking a session immediately invalidates its access.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => void handleLogoutAll()}>
            Sign out all devices
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {sessionError ? (
            <p role="alert" className="text-xs text-destructive">
              {sessionError}
            </p>
          ) : null}

          {sessionsQuery.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : sessionsQuery.data?.sessions.length ? (
            sessionsQuery.data.sessions.map((session, index) => (
              <div key={session.id}>
                {index > 0 ? <Separator className="my-3" /> : null}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium capitalize text-foreground">
                        {session.client_type} session
                      </span>
                      {session.is_current ? <Badge variant="sage">Current</Badge> : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      IP: {session.ip_address ?? "Unknown"} · Expires{" "}
                      {new Date(session.expires_at).toLocaleDateString()}
                    </p>
                  </div>
                  {!session.is_current ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={revokingId === session.id}
                      onClick={() => void handleRevokeSession(session.id)}
                    >
                      {revokingId === session.id ? "Revoking..." : "Revoke"}
                    </Button>
                  ) : null}
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No active sessions found.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <AccountSettingsContent />
    </ProtectedRoute>
  );
}
