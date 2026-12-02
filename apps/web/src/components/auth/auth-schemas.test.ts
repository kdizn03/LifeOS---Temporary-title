import { loginFormSchema, registerFormSchema } from "@lifeos/schemas";
import { describe, expect, it } from "vitest";

describe("Phase 1 authentication schemas", () => {
  it("validates strong registration payloads and rejects weak passwords", () => {
    const valid = registerFormSchema.safeParse({
      full_name: "Jordan Taylor",
      email: "jordan@example.com",
      password: "LifeOS!StrongPassword9",
    });
    expect(valid.success).toBe(true);

    const weak = registerFormSchema.safeParse({
      full_name: "Jordan Taylor",
      email: "jordan@example.com",
      password: "weakpassword",
    });
    expect(weak.success).toBe(false);
  });

  it("validates login credentials structure", () => {
    const valid = loginFormSchema.safeParse({
      email: "jordan@example.com",
      password: "any-non-empty-password",
    });
    expect(valid.success).toBe(true);

    const badEmail = loginFormSchema.safeParse({
      email: "not-an-email",
      password: "secret",
    });
    expect(badEmail.success).toBe(false);
  });
});
