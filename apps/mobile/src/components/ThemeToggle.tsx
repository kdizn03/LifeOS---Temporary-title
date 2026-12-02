import type { ThemeMode } from "@lifeos/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useOptionalAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";

const MODES: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function ThemeToggle() {
  const { mode, setMode, colors, radii, typography } = useTheme();
  const auth = useOptionalAuth();

  const handleSelect = (nextMode: ThemeMode) => {
    setMode(nextMode);
    if (auth?.isAuthenticated) {
      void auth.updateSettings({ theme_mode: nextMode }).catch(() => {
        // Keep local preference if background sync fails
      });
    }
  };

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
            onPress={() => handleSelect(option.value)}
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
