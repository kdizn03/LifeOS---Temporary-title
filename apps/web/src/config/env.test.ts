import { describe, expect, it } from "vitest";
import { parseWebEnv } from "./env";

describe("parseWebEnv", () => {
  it("applies safe Phase 0 defaults when optional public env vars are omitted", () => {
    const parsed = parseWebEnv({});
    expect(parsed.NEXT_PUBLIC_APP_NAME).toBe("LifeOS");
    expect(parsed.NEXT_PUBLIC_APP_ENV).toBe("development");
    expect(parsed.NEXT_PUBLIC_API_BASE_URL).toBe("http://localhost:8000");
  });

  it("rejects malformed API URLs", () => {
    expect(() =>
      parseWebEnv({
        NEXT_PUBLIC_API_BASE_URL: "not-a-valid-url",
      }),
    ).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
  });
});
