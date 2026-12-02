import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import {
  useMobileProductivityMutations,
  useMobileProjects,
} from "@/hooks/useProductivity";
import { useTheme } from "@/theme/ThemeProvider";

export default function MobileProjectsScreen() {
  const router = useRouter();
  const { colors, radii, spacing, typography } = useTheme();
  const projectsQuery = useMobileProjects();
  const mutations = useMobileProductivityMutations();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const handleCreate = async () => {
    if (!name.trim()) return;
    await mutations.createProject.mutateAsync({
      name: name.trim(),
      description: description.trim() || null,
      color: "#632D40",
    });
    setName("");
    setDescription("");
  };

  return (
    <Screen
      refreshing={projectsQuery.isRefetching}
      onRefresh={() => void projectsQuery.refetch()}
    >
      <Card title="New Project">
        <View style={{ gap: spacing[3] }}>
          <TextField label="Name" placeholder="Project name" value={name} onChangeText={setName} />
          <TextField
            label="Description"
            placeholder="Optional description"
            value={description}
            onChangeText={setDescription}
          />
          <Button
            label={mutations.createProject.isPending ? "Creating..." : "Create Project"}
            disabled={!name.trim() || mutations.createProject.isPending}
            onPress={() => void handleCreate()}
          />
        </View>
      </Card>

      <Card title={`Projects (${projectsQuery.data?.total ?? 0})`}>
        <View style={{ gap: spacing[3] }}>
          {projectsQuery.data?.items.length ? (
            projectsQuery.data.items.map((proj) => (
              <Pressable
                key={proj.id}
                onPress={() => router.push(`/(app)/projects/${proj.id}`)}
                style={[
                  styles.projCard,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text
                    style={{
                      color: colors.textPrimary,
                      fontSize: typography.fontSize.base,
                      fontWeight: typography.fontWeight.semibold,
                    }}
                  >
                    {proj.name}
                  </Text>
                  <Badge label={proj.status} />
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
                  {proj.completed_tasks}/{proj.total_tasks} tasks ({proj.progress_percent}%)
                </Text>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  projCard: {
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
