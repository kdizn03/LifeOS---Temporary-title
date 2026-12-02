import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import {
  useMobileCalendarFeed,
  useMobileProductivityMutations,
} from "@/hooks/useProductivity";
import { useTheme } from "@/theme/ThemeProvider";

type MobileCalendarMode = "day" | "week" | "month";

export default function MobileCalendarScreen() {
  const router = useRouter();
  const { colors, radii, spacing, typography } = useTheme();
  const [mode, setMode] = useState<MobileCalendarMode>("week");
  const [offset, setOffset] = useState(0);
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");

  const range = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (mode === "day") {
      start.setDate(start.getDate() + offset);
      const end = new Date(start);
      end.setHours(23, 59, 59, 999);
      return { start, end };
    }
    if (mode === "week") {
      start.setDate(start.getDate() + offset * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      return { start, end };
    }
    const monthStart = new Date(start.getFullYear(), start.getMonth() + offset, 1, 0, 0, 0, 0);
    const monthEnd = new Date(start.getFullYear(), start.getMonth() + offset + 1, 0, 23, 59, 59, 999);
    return { start: monthStart, end: monthEnd };
  }, [mode, offset]);

  const feedQuery = useMobileCalendarFeed(range.start.toISOString(), range.end.toISOString());
  const mutations = useMobileProductivityMutations();

  const handleQuickEvent = async () => {
    if (!title.trim()) return;
    const startAt = new Date(range.start);
    startAt.setHours(10, 0, 0, 0);
    const endAt = new Date(startAt);
    endAt.setHours(11, 0, 0, 0);
    await mutations.createEvent.mutateAsync({
      title: title.trim(),
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
      location: location.trim() || null,
      color: "#632D40",
    });
    setTitle("");
    setLocation("");
  };

  return (
    <Screen refreshing={feedQuery.isRefetching} onRefresh={() => void feedQuery.refetch()}>
      <View style={styles.chipRow}>
        {(["day", "week", "month"] as const).map((m) => (
          <Pressable
            key={m}
            onPress={() => {
              setMode(m);
              setOffset(0);
            }}
            style={[
              styles.chip,
              {
                borderColor: mode === m ? colors.primary : colors.border,
                backgroundColor: mode === m ? colors.primary : colors.card,
                borderRadius: radii.sm,
              },
            ]}
          >
            <Text
              style={{
                color: mode === m ? colors.primaryForeground : colors.textSecondary,
                fontSize: 12,
                textTransform: "capitalize",
              }}
            >
              {m}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.navRow}>
        <Button label="Prev" variant="outline" onPress={() => setOffset((v) => v - 1)} />
        <Button label="Today" variant="outline" onPress={() => setOffset(0)} />
        <Button label="Next" variant="outline" onPress={() => setOffset((v) => v + 1)} />
      </View>

      <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
        Range: {range.start.toLocaleDateString()} – {range.end.toLocaleDateString()}
      </Text>

      <Card title="Quick Event" subtitle="Schedules 10:00–11:00 on range start date">
        <View style={{ gap: spacing[3] }}>
          <TextField label="Title" placeholder="Event title" value={title} onChangeText={setTitle} />
          <TextField
            label="Location"
            placeholder="Optional location"
            value={location}
            onChangeText={setLocation}
          />
          <Button
            label="Add Event"
            disabled={!title.trim() || mutations.createEvent.isPending}
            onPress={() => void handleQuickEvent()}
          />
        </View>
      </Card>

      <Card title={`Events (${feedQuery.data?.events.length ?? 0})`}>
        <View style={{ gap: spacing[2] }}>
          {feedQuery.data?.events.length ? (
            feedQuery.data.events.map((ev) => (
              <View
                key={ev.id}
                style={[
                  styles.item,
                  {
                    borderColor: colors.primary,
                    backgroundColor: colors.background,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: colors.textPrimary,
                      fontSize: typography.fontSize.sm,
                      fontWeight: typography.fontWeight.semibold,
                    }}
                  >
                    {ev.title}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                    {new Date(ev.start_at).toLocaleString()}
                    {ev.location ? ` · ${ev.location}` : ""}
                  </Text>
                </View>
                <Badge label="Event" />
              </View>
            ))
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              No events in this range.
            </Text>
          )}
        </View>
      </Card>

      <Card title={`Scheduled Tasks (${feedQuery.data?.tasks.length ?? 0})`}>
        <View style={{ gap: spacing[2] }}>
          {feedQuery.data?.tasks.length ? (
            feedQuery.data.tasks.map((task) => (
              <Pressable
                key={task.id}
                onPress={() => router.push(`/(app)/tasks/${task.id}`)}
                style={[
                  styles.item,
                  {
                    borderColor: colors.champagne,
                    backgroundColor: colors.background,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.textPrimary, fontSize: typography.fontSize.sm }}>
                    {task.title}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                    {task.due_date ? `Due ${new Date(task.due_date).toLocaleDateString()}` : ""}
                  </Text>
                </View>
                <Badge label="Task" tone="warning" />
              </Pressable>
            ))
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
              No scheduled tasks in this range.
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
    gap: 8,
  },
  chip: {
    flex: 1,
    borderWidth: 1,
    alignItems: "center",
    paddingVertical: 8,
  },
  navRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    padding: 10,
  },
});
