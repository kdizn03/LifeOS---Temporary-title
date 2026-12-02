import type { ReminderStatus } from "@lifeos/types";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import {
  useMobileProductivityMutations,
  useMobileReminders,
} from "@/hooks/useProductivity";
import { useTheme } from "@/theme/ThemeProvider";

export default function MobileRemindersScreen() {
  const { colors, radii, spacing, typography } = useTheme();
  const [statusFilter, setStatusFilter] = useState<ReminderStatus | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [hoursFromNow, setHoursFromNow] = useState("2");

  const remindersQuery = useMobileReminders(statusFilter);
  const mutations = useMobileProductivityMutations();

  const handleCreate = async () => {
    if (!title.trim()) return;
    const offsetHours = Math.max(1, Number.parseInt(hoursFromNow, 10) || 2);
    const remindAt = new Date(Date.now() + offsetHours * 3600 * 1000).toISOString();
    await mutations.createReminder.mutateAsync({
      title: title.trim(),
      remind_at: remindAt,
    });
    setTitle("");
  };

  return (
    <Screen
      refreshing={remindersQuery.isRefetching}
      onRefresh={() => void remindersQuery.refetch()}
    >
      <Card title="New Reminder">
        <View style={{ gap: spacing[3] }}>
          <TextField
            label="Reminder title"
            placeholder="Follow up on proposal..."
            value={title}
            onChangeText={setTitle}
          />
          <TextField
            label="Hours from now"
            value={hoursFromNow}
            onChangeText={setHoursFromNow}
            keyboardType="number-pad"
          />
          <Button
            label={mutations.createReminder.isPending ? "Creating..." : "Create Reminder"}
            disabled={!title.trim() || mutations.createReminder.isPending}
            onPress={() => void handleCreate()}
          />
        </View>
      </Card>

      <View style={styles.chipRow}>
        {([undefined, "pending", "completed", "dismissed"] as const).map((st) => (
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
                textTransform: "capitalize",
              }}
            >
              {st ?? "All"}
            </Text>
          </Pressable>
        ))}
      </View>

      <Card title={`Reminders (${remindersQuery.data?.total ?? 0})`}>
        <View style={{ gap: spacing[3] }}>
          {remindersQuery.data?.items.length ? (
            remindersQuery.data.items.map((rem) => (
              <View
                key={rem.id}
                style={[
                  styles.remCard,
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
                      fontSize: typography.fontSize.sm,
                      fontWeight: typography.fontWeight.semibold,
                      flex: 1,
                    }}
                  >
                    {rem.title}
                  </Text>
                  <Badge
                    label={rem.status}
                    tone={rem.status === "completed" ? "success" : "warning"}
                  />
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                  {new Date(rem.remind_at).toLocaleString()}
                </Text>
                {rem.status === "pending" ? (
                  <View style={styles.actionRow}>
                    <Button
                      label="Complete"
                      onPress={() => mutations.completeReminder.mutate(rem.id)}
                      style={{ flex: 1 }}
                    />
                    <Button
                      label="Dismiss"
                      variant="outline"
                      onPress={() => mutations.dismissReminder.mutate(rem.id)}
                      style={{ flex: 1 }}
                    />
                  </View>
                ) : null}
              </View>
            ))
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              No reminders found.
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
  remCard: {
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
});
