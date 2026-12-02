import type { ThemeMode } from "@lifeos/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

const MODES: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function ThemeToggle() {
  const { mode, setMode, colors, radii, typography } = useTheme();

  return (
    <View
      style={[
        styles.group,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: radii.md,
        },
      ]}
    >
      {MODES.map((option) => {
        const active = mode === option.value;
        return (
          <Pressable
            key={option.value}
            onPress={() => setMode(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[
              styles.item,
              {
                backgroundColor: active ? colors.primary : "transparent",
                borderRadius: radii.sm,
              },
            ]}
          >
            <Text
              style={{
                color: active ? colors.primaryForeground : colors.textSecondary,
                fontSize: typography.fontSize.xs,
                fontWeight: typography.fontWeight.medium,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: "row",
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  item: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 7,
  },
});
