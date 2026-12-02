import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "LifeOS",
  slug: "lifeos",
  version: "0.1.0",
  scheme: "lifeos",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  newArchEnabled: true,
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.lifeos.app",
  },
  android: {
    package: "com.lifeos.app",
    adaptiveIcon: {
      backgroundColor: "#632D40",
    },
  },
  web: {
    bundler: "metro",
    output: "single",
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-notifications",
      {
        color: "#632D40",
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
});
