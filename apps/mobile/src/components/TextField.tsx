import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  helperText?: string;
}

export function TextField({ label, error, helperText, style, ...rest }: TextFieldProps) {
  const { colors, radii, spacing, typography } = useTheme();

  return (
    <View style={{ gap: spacing[1] }}>
      <Text
        style={{
          color: colors.textPrimary,
          fontSize: typography.fontSize.sm,
          fontWeight: typography.fontWeight.medium,
        }}
      >
        {label}
      </Text>
      <TextInput
        placeholderTextColor={colors.textSecondary}
        style={[
          styles.input,
          {
            backgroundColor: colors.inputBackground,
            borderColor: error ? colors.statusDanger : colors.border,
            borderRadius: radii.md,
            color: colors.textPrimary,
            fontSize: typography.fontSize.sm,
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[3],
          },
          style,
        ]}
        {...rest}
      />
      {helperText && !error ? (
        <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
          {helperText}
        </Text>
      ) : null}
      {error ? (
        <Text style={{ color: colors.statusDanger, fontSize: typography.fontSize.xs }}>{error}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
  },
});
