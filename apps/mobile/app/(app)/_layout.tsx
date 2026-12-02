import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { Screen } from "@/components/Screen";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * Protected navigation group: redirects unauthenticated users to /(auth)/login.
 */
export default function ProtectedAppLayout() {
  const { status, isAuthenticated } = useAuth();
  const { colors } = useTheme();

  if (status === "loading") {
    return (
      <Screen scroll={false}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      </Screen>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.sidebar },
        headerTintColor: colors.sidebarForeground,
        headerTitleStyle: { fontWeight: "600" },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: "LifeOS" }} />
      <Stack.Screen name="settings" options={{ title: "Account & Settings" }} />
    </Stack>
  );
}
