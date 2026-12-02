import { ApiClientError } from "@lifeos/api-client";
import { registerFormSchema, type RegisterFormValues } from "@lifeos/schemas";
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

export default function MobileRegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const { colors, spacing, typography } = useTheme();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useValidatedForm<RegisterFormValues>(registerFormSchema, {
    defaultValues: {
      full_name: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await register(values);
      router.replace("/(app)");
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : "Unable to create account right now. Check API connectivity.",
      );
    }
  };

  return (
    <Screen>
      <Card
        title="Create your LifeOS account"
        subtitle="Your profile and Burgundy Luxe theme sync across all your devices."
      >
        <View style={{ gap: spacing[4] }}>
          {serverError ? (
            <Text style={{ color: colors.statusDanger, fontSize: typography.fontSize.xs }}>
              {serverError}
            </Text>
          ) : null}

          <Controller
            control={control}
            name="full_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Full name"
                value={value}
                onBlur={onBlur}
                onChangeText={onChange}
                autoCapitalize="words"
                textContentType="name"
                placeholder="Jordan Taylor"
                error={errors.full_name?.message}
              />
            )}
          />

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
                textContentType="newPassword"
                placeholder="At least 10 characters"
                helperText="Include uppercase, lowercase, number, and symbol."
                error={errors.password?.message}
              />
            )}
          />

          <Button
            label={isSubmitting ? "Creating account..." : "Create account"}
            onPress={() => void handleSubmit(onSubmit)()}
            disabled={isSubmitting}
          />

          <View style={{ flexDirection: "row", justifyContent: "center", gap: spacing[1] }}>
            <Text style={{ color: colors.textSecondary, fontSize: typography.fontSize.xs }}>
              Already have an account?
            </Text>
            <Link
              href="/(auth)/login"
              style={{
                color: colors.primary,
                fontSize: typography.fontSize.xs,
                fontWeight: typography.fontWeight.semibold,
              }}
            >
              Sign in
            </Link>
          </View>
        </View>
      </Card>
    </Screen>
  );
}
