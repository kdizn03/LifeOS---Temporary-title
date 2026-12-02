import { ApiClientError } from "@lifeos/api-client";
import type { Task } from "@lifeos/types";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import {
  useMobileDashboard,
  useMobileProductivityMutations,
} from "@/hooks/useProductivity";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";

export default function MobileDashboardScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { colors, radii, spacing, typography } = useTheme();
  const dashboardQuery = useMobileDashboard();
  const mutations = useMobileProductivityMutations();

  const [quickTitle, setQuickTitle] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);

  const handleQuickAdd = async () => {
    setQuickError(null);
    if (!quickTitle.trim()) return;
    try {
      await mutations.createTask.mutateAsync({
        title: quickTitle.trim(),
        priority: "medium",
        due_date: new Date().toISOString(),
      });
      setQuickTitle("");
    } catch (err) {
      setQuickError(err instanceof ApiClientError ? err.message : "Could not add task.");
    }
  };

  const toggleTask = (task: Task) => {
    if (task.status === "completed") mutations.reopenTask.mutate(task.id);
    else mutations.completeTask.mutate(task.id);
  };

  const data = dashboardQuery.data;

  return (
    <Screen
      refreshing={dashboardQuery.isRefetching}
      onRefresh={() => void dashboardQuery.refetch()}
    >
      <View style={{ gap: spacing[1] }}>
        <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
          {new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </Text>
        <Text
          style={{
            color: colors.textPrimary,
            fontSize: typography.fontSize["2xl"],
            fontWeight: typography.fontWeight.semibold,
          }}
        >
          Welcome, {user?.full_name.split(" ")[0] ?? "there"}
        </Text>
      </View>

      {/* Navigation Grid */}
      <View style={styles.navGrid}>
        <Button label="Tasks" onPress={() => router.push("/(app)/tasks")} style={styles.navBtn} />
        <Button
          label="Projects"
          onPress={() => router.push("/(app)/projects")}
          style={styles.navBtn}
        />
        <Button
          label="Calendar"
          variant="outline"
          onPress={() => router.push("/(app)/calendar")}
          style={styles.navBtn}
        />
        <Button
          label="Reminders"
          variant="outline"
          onPress={() => router.push("/(app)/reminders")}
          style={styles.navBtn}
        />
      </View>

      {/* Quick Add */}
      <Card title="Quick Add Task" subtitle="Due today">
        <View style={{ gap: spacing[3] }}>
          <TextField
            label="Title"
            placeholder="Capture a task..."
            value={quickTitle}
            onChangeText={setQuickTitle}
            error={quickError ?? undefined}
          />
          <Button
            label={mutations.createTask.isPending ? "Adding..." : "Add Task"}
            disabled={!quickTitle.trim() || mutations.createTask.isPending}
            onPress={() => void handleQuickAdd()}
          />
        </View>
      </Card>

      {/* Stats */}
      {data ? (
        <Card
          title="Productivity Summary"
          subtitle={`${data.stats.completed_tasks}/${data.stats.total_tasks} completed (${data.stats.completion_rate}%)`}
        >
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "700" }}>
                {data.stats.due_today_tasks}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Today</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={{ color: colors.statusDanger, fontSize: 20, fontWeight: "700" }}>
                {data.stats.overdue_tasks}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Overdue</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: "700" }}>
                {data.stats.in_progress_tasks}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>In Progress</Text>
            </View>
          </View>
        </Card>
      ) : null}

      {/* Today's Tasks */}
      <Card title="Due Today" subtitle={`${data?.today_tasks.length ?? 0} tasks`}>
        <View style={{ gap: spacing[2] }}>
          {data?.today_tasks.length ? (
            data.today_tasks.map((task) => (
              <Pressable
                key={task.id}
                onPress={() => router.push(`/(app)/tasks/${task.id}`)}
                style={[
                  styles.itemRow,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <Pressable
                  onPress={() => toggleTask(task)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: task.status === "completed" }}
                  style={[
                    styles.checkBox,
                    {
                      borderColor: colors.primary,
                      backgroundColor:
                        task.status === "completed" ? colors.primary : "transparent",
                    },
                  ]}
                />
                <Text
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    color:
                      task.status === "completed" ? colors.textSecondary : colors.textPrimary,
                    textDecorationLine: task.status === "completed" ? "line-through" : "none",
                    fontSize: typography.fontSize.sm,
                  }}
                >
                  {task.title}
                </Text>
                <Badge label={task.priority} />
              </Pressable>
            ))
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              No tasks due today.
            </Text>
          )}
        </View>
      </Card>

      {/* Project Progress */}
      <Card title="Project Progress" subtitle={`${data?.project_progress.length ?? 0} active`}>
        <View style={{ gap: spacing[3] }}>
          {data?.project_progress.length ? (
            data.project_progress.map((proj) => (
              <Pressable
                key={proj.id}
                onPress={() => router.push(`/(app)/projects/${proj.id}`)}
                style={{ gap: spacing[1] }}
              >
                <View style={styles.rowBetween}>
                  <Text
                    style={{
                      color: colors.textPrimary,
                      fontSize: typography.fontSize.sm,
                      fontWeight: typography.fontWeight.medium,
                    }}
                  >
                    {proj.name}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
                    {proj.progress_percent}%
                  </Text>
                </View>
                <View
                  style={{
                    height: 6,
                    borderRadius: radii.sm,
                    backgroundColor: colors.border,
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      height: "100%",
                      width: `${Math.min(100, proj.progress_percent)}%`,
                      backgroundColor: proj.color || colors.primary,
                    }}
                  />
                </View>
              </Pressable>
            ))
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              No active projects yet.
            </Text>
          )}
        </View>
      </Card>

      <View style={{ gap: spacing[2] }}>
        <Button
          label="Account & Settings"
          variant="outline"
          onPress={() => router.push("/(app)/settings")}
        />
        <Button
          label="Sign out"
          variant="outline"
          onPress={() => void logout().then(() => router.replace("/(auth)/login"))}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  navGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  navBtn: {
    width: "48%",
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  statBox: {
    alignItems: "center",
    flex: 1,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    padding: 10,
  },
  checkBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
