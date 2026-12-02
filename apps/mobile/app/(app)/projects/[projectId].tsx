import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import {
  useMobileProductivityMutations,
  useMobileProject,
  useMobileProjectTasks,
} from "@/hooks/useProductivity";
import { useTheme } from "@/theme/ThemeProvider";

export default function MobileProjectDetailScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const router = useRouter();
  const { colors, radii, spacing, typography } = useTheme();

  const projectQuery = useMobileProject(projectId ?? "");
  const tasksQuery = useMobileProjectTasks(projectId ?? "");
  const mutations = useMobileProductivityMutations();
  const [newTaskTitle, setNewTaskTitle] = useState("");

  const project = projectQuery.data;
  if (!project) {
    return (
      <Screen>
        <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
          {projectQuery.isPending ? "Loading project..." : "Project not found."}
        </Text>
      </Screen>
    );
  }

  const handleAddTask = async () => {
    if (!newTaskTitle.trim()) return;
    await mutations.createTask.mutateAsync({
      title: newTaskTitle.trim(),
      project_id: project.id,
      priority: "medium",
    });
    setNewTaskTitle("");
  };

  return (
    <Screen
      refreshing={projectQuery.isRefetching || tasksQuery.isRefetching}
      onRefresh={() => {
        void projectQuery.refetch();
        void tasksQuery.refetch();
      }}
    >
      <Card
        title={project.name}
        subtitle={`${project.completed_tasks}/${project.total_tasks} tasks (${project.progress_percent}%)`}
      >
        <View style={{ gap: spacing[2] }}>
          {project.description ? (
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              {project.description}
            </Text>
          ) : null}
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
                width: `${Math.min(100, project.progress_percent)}%`,
                backgroundColor: project.color || colors.primary,
              }}
            />
          </View>
        </View>
      </Card>

      <Card title="Add Task to Project">
        <View style={{ gap: spacing[3] }}>
          <TextField
            label="Task title"
            placeholder="New project task..."
            value={newTaskTitle}
            onChangeText={setNewTaskTitle}
          />
          <Button
            label="Add Task"
            disabled={!newTaskTitle.trim() || mutations.createTask.isPending}
            onPress={() => void handleAddTask()}
          />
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
                    styles.row,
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
                  <Text
                    style={{
                      flex: 1,
                      color: done ? colors.textSecondary : colors.textPrimary,
                      textDecorationLine: done ? "line-through" : "none",
                      fontSize: typography.fontSize.sm,
                    }}
                  >
                    {task.title}
                  </Text>
                  <Badge label={task.priority} />
                </Pressable>
              );
            })
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              No tasks in this project yet.
            </Text>
          )}
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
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
});
