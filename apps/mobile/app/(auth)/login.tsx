import { ApiClientError } from "@lifeos/api-client";
import { loginFormSchema, type LoginFormValues } from "@lifeos/schemas";
import { APP_NAME, APP_TAGLINE } from "@lifeos/shared";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { Text, View } from "react-native";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { useValidatedForm } from "@/lib/forms";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";

export default function MobileLoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const { colors, spacing, typography } = useTheme();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useValidatedForm<LoginFormValues>(loginFormSchema, {
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values);
      router.replace("/(app)");
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to sign in right now. Check API connectivity.",
      );
    }
  };

  return (
    <Screen>
      <View style={{ gap: spacing[1] }}>
        <Text
          style={{
            color: colors.textPrimary,
            fontSize: typography.fontSize["2xl"],
            fontWeight: typography.fontWeight.semibold,
          }}
        >
          {APP_NAME}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.sm }}>
          {APP_TAGLINE}
        </Text>
      </View>

      <Card title="Sign in" subtitle="Tokens are protected with native Expo SecureStore.">
        <View style={{ gap: spacing[4] }}>
          {serverError ? (
            <Text style={{ color: colors.statusDanger, fontSize: typography.fontSize.xs }}>
              {serverError}
            </Text>
          ) : null}

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Email"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                placeholder="you@example.com"
                error={errors.email?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Password"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                secureTextEntry
                textContentType="password"
                placeholder="••••••••••"
                error={errors.password?.message}
              />
            )}
          />

          <Button
            label={isSubmitting ? "Signing in..." : "Sign in"}
            onPress={() => void handleSubmit(onSubmit)()}
            disabled={isSubmitting}
          />

          <View style={{ flexDirection: "row", justifyContent: "center", gap: spacing[1] }}>
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
              New to LifeOS?
            </Text>
            <Link
              href="/(auth)/register"
              style={{
                color: colors.primary,
                fontSize: typography.fontSize.xs,
                fontWeight: typography.fontWeight.semibold,
              }}
            >
              Create account
            </Link>
          </View>
        </View>
      </Card>
    </Screen>
  );
}
