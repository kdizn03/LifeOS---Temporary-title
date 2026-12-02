import { burgundyLuxePalette } from "@lifeos/ui-tokens";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

/**
 * Configures default foreground notification presentation.
 * Scheduling and push token registration will be activated in Phase 5 (Reminders & Notifications).
 */
export function configureNotificationDefaults(): void {
  if (Platform.OS === "web") {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync("lifeos-default", {
    name: "LifeOS General",
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: burgundyLuxePalette.primaryBurgundy,
  });
}

export async function getNotificationPermissionStatus(): Promise<{
  supported: boolean;
  status: string;
}> {
  if (Platform.OS === "web" || !Device.isDevice) {
    return { supported: false, status: "unavailable-on-simulator" };
  }

  const existing = await Notifications.getPermissionsAsync();
  return { supported: true, status: existing.status };
}
