import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

interface BadgeProps {
  label: string;
  tone?: "default" | "success" | "warning" | "danger";
}

export function Badge({ label, tone = "default" }: BadgeProps) {
  const { colors, radii, typography } = useTheme();

  const accentColor =
    tone === "success"
      ? colors.statusSuccess
      : tone === "warning"
        ? colors.statusWarning
        : tone === "danger"
          ? colors.statusDanger
          : colors.primary;

  return (
    <View
      style={[
        styles.badge,
        {
          borderColor: accentColor,
          borderRadius: radii.sm,
        },
      ]}
    >
      <Text
        style={{
          color: accentColor,
          fontSize: typography.fontSize.xs,
          fontWeight: typography.fontWeight.medium,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
});
