import { Redirect, Stack } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { Screen } from "@/components/Screen";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";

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
      <Stack.Screen name="index" options={{ title: "Dashboard" }} />
      <Stack.Screen name="tasks/index" options={{ title: "Tasks" }} />
      <Stack.Screen name="tasks/[taskId]" options={{ title: "Task Details" }} />
      <Stack.Screen name="projects/index" options={{ title: "Projects" }} />
      <Stack.Screen name="projects/[projectId]" options={{ title: "Project Details" }} />
      <Stack.Screen name="calendar" options={{ title: "Calendar" }} />
      <Stack.Screen name="reminders" options={{ title: "Reminders" }} />
      <Stack.Screen name="settings" options={{ title: "Account & Settings" }} />
    </Stack>
  );
}
