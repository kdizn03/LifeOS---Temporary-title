import { z } from "zod";

const webEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("LifeOS"),
  NEXT_PUBLIC_APP_ENV: z.enum(["development", "staging", "production", "test"]).default("development"),
  NEXT_PUBLIC_API_BASE_URL: z
    .string()
    .url("NEXT_PUBLIC_API_BASE_URL must be a valid URL")
    .default("http://localhost:8000"),
});

export type WebEnv = z.infer<typeof webEnvSchema>;

export function parseWebEnv(input: Record<string, string | undefined>): WebEnv {
  const result = webEnvSchema.safeParse({
    NEXT_PUBLIC_APP_NAME: input.NEXT_PUBLIC_APP_NAME || undefined,
    NEXT_PUBLIC_APP_ENV: input.NEXT_PUBLIC_APP_ENV || undefined,
    NEXT_PUBLIC_API_BASE_URL: input.NEXT_PUBLIC_API_BASE_URL || undefined,
  });

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid web environment configuration: ${formatted}`);
  }

  return result.data;
}

export const env: WebEnv = parseWebEnv({
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
});
