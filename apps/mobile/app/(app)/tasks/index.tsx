import type { TaskPriority, TaskStatus } from "@lifeos/types";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { useMobileProductivityMutations, useMobileTasks } from "@/hooks/useProductivity";
import { useTheme } from "@/theme/ThemeProvider";

export default function MobileTasksScreen() {
  const router = useRouter();
  const { colors, radii, spacing, typography } = useTheme();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | undefined>(undefined);
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("medium");

  const tasksQuery = useMobileTasks({
    search: search.trim() || undefined,
    status: statusFilter,
    root_only: true,
  });
  const mutations = useMobileProductivityMutations();

  const handleAdd = async () => {
    if (!newTitle.trim()) return;
    await mutations.createTask.mutateAsync({
      title: newTitle.trim(),
      priority: newPriority,
    });
    setNewTitle("");
  };

  return (
    <Screen
      refreshing={tasksQuery.isRefetching}
      onRefresh={() => void tasksQuery.refetch()}
    >
      <Card title="New Task">
        <View style={{ gap: spacing[3] }}>
          <TextField
            label="Task title"
            placeholder="What needs to be done?"
            value={newTitle}
            onChangeText={setNewTitle}
          />
          <View style={styles.chipRow}>
            {(["low", "medium", "high", "urgent"] as const).map((p) => (
              <Pressable
                key={p}
                onPress={() => setNewPriority(p)}
                style={[
                  styles.chip,
                  {
                    borderColor: newPriority === p ? colors.primary : colors.border,
                    backgroundColor: newPriority === p ? colors.primary : colors.card,
                    borderRadius: radii.sm,
                  },
                ]}
              >
                <Text
                  style={{
                    color: newPriority === p ? colors.primaryForeground : colors.textSecondary,
                    fontSize: 12,
                    textTransform: "capitalize",
                  }}
                >
                  {p}
                </Text>
              </Pressable>
            ))}
          </View>
          <Button
            label={mutations.createTask.isPending ? "Creating..." : "Create Task"}
            disabled={!newTitle.trim() || mutations.createTask.isPending}
            onPress={() => void handleAdd()}
          />
        </View>
      </Card>

      <Card title="Filter & Search">
        <View style={{ gap: spacing[3] }}>
          <TextField
            label="Search"
            placeholder="Search tasks..."
            value={search}
            onChangeText={setSearch}
          />
          <View style={styles.chipRow}>
            {([undefined, "todo", "in_progress", "completed"] as const).map((st) => (
              <Pressable
                key={st ?? "all"}
                onPress={() => setStatusFilter(st)}
                style={[
                  styles.chip,
                  {
                    borderColor: statusFilter === st ? colors.primary : colors.border,
                    backgroundColor: statusFilter === st ? colors.primary : colors.card,
                    borderRadius: radii.sm,
                  },
                ]}
              >
                <Text
                  style={{
                    color: statusFilter === st ? colors.primaryForeground : colors.textSecondary,
                    fontSize: 12,
                  }}
                >
                  {st ? st.replace("_", " ") : "All"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Card>

      <Card title={`Tasks (${tasksQuery.data?.total ?? 0})`}>
        <View style={{ gap: spacing[2] }}>
          {tasksQuery.data?.items.length ? (
            tasksQuery.data.items.map((task) => {
              const done = task.status === "completed";
              return (
                <Pressable
                  key={task.id}
                  onPress={() => router.push(`/(app)/tasks/${task.id}`)}
                  style={[
                    styles.taskRow,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() =>
                      done
                        ? mutations.reopenTask.mutate(task.id)
                        : mutations.completeTask.mutate(task.id)
                    }
                    style={[
                      styles.checkBox,
                      {
                        borderColor: colors.primary,
                        backgroundColor: done ? colors.primary : "transparent",
                      },
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: done ? colors.textSecondary : colors.textPrimary,
                        textDecorationLine: done ? "line-through" : "none",
                        fontSize: typography.fontSize.sm,
                        fontWeight: typography.fontWeight.medium,
                      }}
                    >
                      {task.title}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                      {task.project ? `${task.project.name} · ` : ""}
                      {task.due_date
                        ? `Due ${new Date(task.due_date).toLocaleDateString()}`
                        : "No due date"}
                    </Text>
                  </View>
                  <Badge label={task.priority} />
                </Pressable>
              );
            })
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              No tasks found.
            </Text>
          )}
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    padding: 12,
  },
  checkBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
  },
});
