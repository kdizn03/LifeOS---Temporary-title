import { Pressable, StyleSheet, Text, type ViewStyle } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "outline";
  disabled?: boolean;
  style?: ViewStyle;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  style,
}: ButtonProps) {
  const { colors, radii, spacing, typography } = useTheme();

  const isPrimary = variant === "primary";

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: isPrimary
            ? pressed
              ? colors.primaryHover
              : colors.primary
            : colors.card,
          borderColor: isPrimary ? colors.primary : colors.border,
          borderRadius: radii.md,
          paddingHorizontal: spacing[4],
          paddingVertical: spacing[3],
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      <Text
        style={{
          color: isPrimary ? colors.primaryForeground : colors.textPrimary,
          fontSize: typography.fontSize.sm,
          fontWeight: typography.fontWeight.medium,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
