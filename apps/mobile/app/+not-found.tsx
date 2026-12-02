import { Link } from "expo-router";
import { Text, View } from "react-native";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { useTheme } from "@/theme/ThemeProvider";

export default function NotFoundScreen() {
  const { colors, spacing, typography } = useTheme();

  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Card
          title="Screen Not Found"
          subtitle="This route is not registered in the Phase 0 mobile foundation."
        >
          <Link
            href="/"
            style={{
              color: colors.primary,
              fontSize: typography.fontSize.sm,
              fontWeight: typography.fontWeight.medium,
              marginTop: spacing[2],
            }}
          >
            Return to Home
          </Link>
        </Card>
      </View>
    </Screen>
  );
}
