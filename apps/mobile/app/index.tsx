import { Redirect } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";
import { Screen } from "@/components/Screen";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";

export default function EntryRoute() {
  const { status, isAuthenticated } = useAuth();
  const { colors, spacing, typography } = useTheme();

  if (status === "loading") {
    return (
      <Screen scroll={false}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: spacing[3] }}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
            Restoring LifeOS session...
          </Text>
        </View>
      </Screen>
    );
  }

  return <Redirect href={isAuthenticated ? "/(app)" : "/(auth)/login"} />;
}
