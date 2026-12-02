import { z } from "zod";

const mobileEnvSchema = z.object({
  EXPO_PUBLIC_APP_NAME: z.string().min(1).default("LifeOS"),
  EXPO_PUBLIC_APP_ENV: z.enum(["development", "staging", "production", "test"]).default("development"),
  EXPO_PUBLIC_API_BASE_URL: z
    .string()
    .url("EXPO_PUBLIC_API_BASE_URL must be a valid URL")
    .default("http://localhost:8000"),
});

export type MobileEnv = z.infer<typeof mobileEnvSchema>;

function parseMobileEnv(): MobileEnv {
  const result = mobileEnvSchema.safeParse({
    EXPO_PUBLIC_APP_NAME: process.env.EXPO_PUBLIC_APP_NAME || undefined,
    EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV || undefined,
    EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL || undefined,
  });

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid mobile environment configuration: ${details}`);
  }

  return result.data;
}

export const mobileEnv = parseMobileEnv();
