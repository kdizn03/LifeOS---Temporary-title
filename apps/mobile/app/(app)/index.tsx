import { APP_NAME, APP_TAGLINE, formatLatency } from "@lifeos/shared";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { ThemeToggle } from "@/components/ThemeToggle";
import { mobileEnv } from "@/config/env";
import { useAuth } from "@/providers/AuthProvider";
import { apiClient } from "@/services/api";
import { useTheme } from "@/theme/ThemeProvider";

export default function AuthenticatedHomeScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { colors, spacing, typography } = useTheme();
  const [signingOut, setSigningOut] = useState(false);

  const healthQuery = useQuery({
    queryKey: ["mobile-system-health"],
    queryFn: () => apiClient.getHealth(),
  });

  const dbQuery = useQuery({
    queryKey: ["mobile-db-health"],
    queryFn: () => apiClient.getDatabaseHealth(),
  });

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      router.replace("/(auth)/login");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Screen>
      <View style={{ gap: spacing[2] }}>
        <Badge label="Phase 1 — Authenticated" tone="success" />
        <Text
          style={{
            color: colors.textPrimary,
            fontSize: typography.fontSize["2xl"],
            fontWeight: typography.fontWeight.semibold,
          }}
        >
          Welcome, {user?.full_name ?? APP_NAME}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
          {user?.email} · {APP_TAGLINE}
        </Text>
      </View>

      <Card
        title="Appearance"
        subtitle="Burgundy Luxe theme preference syncs with your LifeOS account."
      >
        <ThemeToggle />
      </Card>

      <Card
        title="Backend Connectivity"
        subtitle={`Target: ${mobileEnv.EXPO_PUBLIC_API_BASE_URL}/api/v1`}
      >
        <View style={{ gap: spacing[3] }}>
          <View style={styles.row}>
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              API Liveness
            </Text>
            <Badge
              label={
                healthQuery.isPending
                  ? "Checking"
                  : healthQuery.isSuccess
                    ? "Online"
                    : "Offline"
              }
              tone={
                healthQuery.isPending
                  ? "default"
                  : healthQuery.isSuccess
                    ? "success"
                    : "danger"
              }
            />
          </View>

          <View style={styles.row}>
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              PostgreSQL
            </Text>
            <Badge
              label={
                dbQuery.isPending
                  ? "Checking"
                  : dbQuery.data?.database.status === "connected"
                    ? `Connected (${formatLatency(dbQuery.data.database.latency_ms)})`
                    : "Unavailable"
              }
              tone={
                dbQuery.isPending
                  ? "default"
                  : dbQuery.data?.database.status === "connected"
                    ? "success"
                    : "danger"
              }
            />
          </View>
        </View>
      </Card>

      <View style={{ gap: spacing[3] }}>
        <Button
          label="Account & Settings"
          onPress={() => router.push("/(app)/settings")}
        />
        <Button
          label={signingOut ? "Signing out..." : "Sign out"}
          variant="outline"
          disabled={signingOut}
          onPress={() => void handleSignOut()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
