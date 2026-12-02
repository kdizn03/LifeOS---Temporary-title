import { APP_NAME, APP_TAGLINE, formatLatency } from "@lifeos/shared";
import { useQuery } from "@tanstack/react-query";
import { StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { ThemeToggle } from "@/components/ThemeToggle";
import { mobileEnv } from "@/config/env";
import { apiClient } from "@/services/api";
import { useTheme } from "@/theme/ThemeProvider";

export default function FoundationHomeScreen() {
  const { colors, spacing, typography } = useTheme();

  const healthQuery = useQuery({
    queryKey: ["mobile-system-health"],
    queryFn: () => apiClient.getHealth(),
  });

  const dbQuery = useQuery({
    queryKey: ["mobile-db-health"],
    queryFn: () => apiClient.getDatabaseHealth(),
  });

  const handleRefresh = () => {
    void healthQuery.refetch();
    void dbQuery.refetch();
  };

  return (
    <Screen>
      <View style={{ gap: spacing[2] }}>
        <Badge label="Phase 0 — Mobile Foundation" />
        <Text
          style={{
            color: colors.textPrimary,
            fontSize: typography.fontSize["2xl"],
            fontWeight: typography.fontWeight.semibold,
          }}
        >
          {APP_NAME} — {APP_TAGLINE}
        </Text>
        <Text
          style={{
            color: colors.textSecondary,
            fontSize: typography.fontSize.sm,
            lineHeight: typography.lineHeight.sm,
          }}
        >
          Expo Router foundation configured with TanStack Query, React Hook Form, Expo SecureStore,
          Expo Notifications, and Burgundy Luxe design tokens.
        </Text>
      </View>

      <Card
        title="Appearance"
        subtitle="Light mode is the default. Preference persists via Expo SecureStore."
      >
        <ThemeToggle />
      </Card>

      <Card
        title="API Connectivity"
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

          <Button
            label={healthQuery.isFetching ? "Refreshing..." : "Refresh Status"}
            variant="outline"
            onPress={handleRefresh}
            disabled={healthQuery.isFetching || dbQuery.isFetching}
          />
        </View>
      </Card>

      <Card
        title="Phase 0 Scope"
        subtitle="Core architecture only — business modules begin in Phase 1."
      >
        <Text
          style={{
            color: colors.textSecondary,
            fontSize: typography.fontSize.xs,
            lineHeight: typography.lineHeight.xs + 4,
          }}
        >
          Authentication, tasks, calendar, personal finance, notes, documents, reminders, and AI
          assistant workflows are intentionally deferred to subsequent phases.
        </Text>
      </Card>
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
