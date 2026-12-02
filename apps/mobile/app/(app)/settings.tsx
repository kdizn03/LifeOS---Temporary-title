import { ApiClientError } from "@lifeos/api-client";
import {
  updateProfileSchema,
  updateUserSettingsSchema,
  type UpdateProfileFormValues,
  type UpdateUserSettingsFormValues,
} from "@lifeos/schemas";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { Text, View } from "react-native";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useValidatedForm } from "@/lib/forms";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/theme/ThemeProvider";

export default function MobileSettingsScreen() {
  const router = useRouter();
  const { user, settings, updateProfile, updateSettings, logoutAll } = useAuth();
  const { colors, spacing, typography } = useTheme();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const profileForm = useValidatedForm<UpdateProfileFormValues>(updateProfileSchema, {
    defaultValues: {
      full_name: user?.full_name ?? "",
    },
  });

  const settingsForm = useValidatedForm<UpdateUserSettingsFormValues>(updateUserSettingsSchema, {
    defaultValues: {
      timezone: settings?.timezone ?? "UTC",
      locale: settings?.locale ?? "en-US",
    },
  });

  const onSaveProfile = async (values: UpdateProfileFormValues) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await updateProfile({ full_name: values.full_name });
      setStatusMessage("Profile saved.");
    } catch (error) {
      setErrorMessage(error instanceof ApiClientError ? error.message : "Failed to save profile.");
    }
  };

  const onSavePreferences = async (values: UpdateUserSettingsFormValues) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await updateSettings({
        timezone: values.timezone,
        locale: values.locale,
      });
      setStatusMessage("Preferences synced.");
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError ? error.message : "Failed to save preferences.",
      );
    }
  };

  const handleLogoutAll = async () => {
    await logoutAll();
    router.replace("/(auth)/login");
  };

  return (
    <Screen>
      {statusMessage ? (
        <Text style={{ color: colors.statusSuccess, fontSize: typography.fontSize.sm }}>
          {statusMessage}
        </Text>
      ) : null}
      {errorMessage ? (
        <Text style={{ color: colors.statusDanger, fontSize: typography.fontSize.sm }}>
          {errorMessage}
        </Text>
      ) : null}

      <Card title="Profile" subtitle={user?.email ?? ""}>
        <View style={{ gap: spacing[4] }}>
          <Controller
            control={profileForm.control}
            name="full_name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Full name"
                value={value ?? ""}
                onBlur={onBlur}
                onChangeText={onChange}
                error={profileForm.formState.errors.full_name?.message}
              />
            )}
          />
          <Button
            label={profileForm.formState.isSubmitting ? "Saving..." : "Save profile"}
            onPress={() => void profileForm.handleSubmit(onSaveProfile)()}
            disabled={profileForm.formState.isSubmitting}
          />
        </View>
      </Card>

      <Card title="Theme & Preferences" subtitle="Synced across Web, iOS, and Android.">
        <View style={{ gap: spacing[4] }}>
          <ThemeToggle />
          <Controller
            control={settingsForm.control}
            name="timezone"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Timezone"
                value={value ?? "UTC"}
                onBlur={onBlur}
                onChangeText={onChange}
                error={settingsForm.formState.errors.timezone?.message}
              />
            )}
          />
          <Controller
            control={settingsForm.control}
            name="locale"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Locale"
                value={value ?? "en-US"}
                onBlur={onBlur}
                onChangeText={onChange}
                error={settingsForm.formState.errors.locale?.message}
              />
            )}
          />
          <Button
            label={settingsForm.formState.isSubmitting ? "Saving..." : "Save preferences"}
            onPress={() => void settingsForm.handleSubmit(onSavePreferences)()}
            disabled={settingsForm.formState.isSubmitting}
          />
        </View>
      </Card>

      <Card title="Security" subtitle="Revoke all active Web and Mobile sessions.">
        <Button
          label="Sign out all devices"
          variant="outline"
          onPress={() => void handleLogoutAll()}
        />
      </Card>
    </Screen>
  );
}
