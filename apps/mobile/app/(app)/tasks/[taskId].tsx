import type { TaskPriority, TaskStatus } from "@lifeos/types";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import {
  useMobileProductivityMutations,
  useMobileTags,
  useMobileTaskDetail,
} from "@/hooks/useProductivity";
import { useTheme } from "@/theme/ThemeProvider";

export default function MobileTaskDetailScreen() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const router = useRouter();
  const { colors, radii, spacing, typography } = useTheme();

  const taskQuery = useMobileTaskDetail(taskId ?? "");
  const tagsQuery = useMobileTags();
  const mutations = useMobileProductivityMutations();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (taskQuery.data) {
      setTitle(taskQuery.data.title);
      setDescription(taskQuery.data.description ?? "");
      setStatus(taskQuery.data.status);
      setPriority(taskQuery.data.priority);
    }
  }, [taskQuery.data]);

  const task = taskQuery.data;

  if (!task) {
    return (
      <Screen>
        <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
          {taskQuery.isPending ? "Loading task..." : "Task not found."}
        </Text>
      </Screen>
    );
  }

  const activeTagIds = new Set(task.tags.map((t) => t.id));

  const handleSave = async () => {
    setSavedNotice(null);
    await mutations.updateTask.mutateAsync({
      id: task.id,
      payload: {
        title: title.trim(),
        description: description.trim() || null,
        status,
        priority,
      },
    });
    setSavedNotice("Task updated.");
  };

  const handleToggleTag = (tagId: string) => {
    const next = new Set(activeTagIds);
    if (next.has(tagId)) next.delete(tagId);
    else next.add(tagId);
    mutations.setTaskTags.mutate({ taskId: task.id, tagIds: Array.from(next) });
  };

  const handleAddSubtask = async () => {
    if (!subtaskTitle.trim()) return;
    await mutations.createSubtask.mutateAsync({
      parentId: task.id,
      payload: { title: subtaskTitle.trim(), priority: "medium" },
    });
    setSubtaskTitle("");
  };

  const handleDelete = async () => {
    await mutations.deleteTask.mutateAsync(task.id);
    router.back();
  };

  return (
    <Screen refreshing={taskQuery.isRefetching} onRefresh={() => void taskQuery.refetch()}>
      {savedNotice ? (
        <Text style={{ color: colors.statusSuccess, fontSize: typography.fontSize.sm }}>
          {savedNotice}
        </Text>
      ) : null}

      <Card title="Edit Task">
        <View style={{ gap: spacing[3] }}>
          <TextField label="Title" value={title} onChangeText={setTitle} />
          <TextField
            label="Description"
            value={description}
            onChangeText={setDescription}
            multiline
          />

          <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
            Status
          </Text>
          <View style={styles.chipRow}>
            {(["todo", "in_progress", "completed", "cancelled"] as const).map((s) => (
              <Pressable
                key={s}
                onPress={() => setStatus(s)}
                style={[
                  styles.chip,
                  {
                    borderColor: status === s ? colors.primary : colors.border,
                    backgroundColor: status === s ? colors.primary : colors.card,
                    borderRadius: radii.sm,
                  },
                ]}
              >
                <Text
                  style={{
                    color: status === s ? colors.primaryForeground : colors.textSecondary,
                    fontSize: 12,
                  }}
                >
                  {s.replace("_", " ")}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
            Priority
          </Text>
          <View style={styles.chipRow}>
            {(["low", "medium", "high", "urgent"] as const).map((p) => (
              <Pressable
                key={p}
                onPress={() => setPriority(p)}
                style={[
                  styles.chip,
                  {
                    borderColor: priority === p ? colors.primary : colors.border,
                    backgroundColor: priority === p ? colors.primary : colors.card,
                    borderRadius: radii.sm,
                  },
                ]}
              >
                <Text
                  style={{
                    color: priority === p ? colors.primaryForeground : colors.textSecondary,
                    fontSize: 12,
                    textTransform: "capitalize",
                  }}
                >
                  {p}
                </Text>
              </Pressable>
            ))}
          </View>

          {tagsQuery.data?.items.length ? (
            <>
              <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
                Tags
              </Text>
              <View style={styles.chipRow}>
                {tagsQuery.data.items.map((tag) => {
                  const selected = activeTagIds.has(tag.id);
                  return (
                    <Pressable
                      key={tag.id}
                      onPress={() => handleToggleTag(tag.id)}
                      style={[
                        styles.chip,
                        {
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected ? colors.primary : colors.card,
                          borderRadius: radii.sm,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected ? colors.primaryForeground : colors.textPrimary,
                          fontSize: 12,
                        }}
                      >
                        #{tag.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          <Button
            label={mutations.updateTask.isPending ? "Saving..." : "Save Changes"}
            onPress={() => void handleSave()}
            disabled={mutations.updateTask.isPending}
          />
        </View>
      </Card>

      <Card title={`Subtasks (${task.subtasks.length})`}>
        <View style={{ gap: spacing[3] }}>
          <TextField
            label="Add subtask"
            placeholder="Subtask title..."
            value={subtaskTitle}
            onChangeText={setSubtaskTitle}
          />
          <Button
            label="Add Subtask"
            variant="outline"
            disabled={!subtaskTitle.trim()}
            onPress={() => void handleAddSubtask()}
          />
          {task.subtasks.map((sub) => {
            const done = sub.status === "completed";
            return (
              <View
                key={sub.id}
                style={[
                  styles.subRow,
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
                      ? mutations.reopenTask.mutate(sub.id)
                      : mutations.completeTask.mutate(sub.id)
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
                  {sub.title}
                </Text>
                <Badge label={sub.status} />
              </View>
            );
          })}
        </View>
      </Card>

      <Button label="Delete Task" variant="outline" onPress={() => void handleDelete()} />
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
  subRow: {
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
