import { expect, test } from "@playwright/test";

test("renders Burgundy Luxe Phase 0 shell and toggles theme", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /LifeOS — Your Life, Organized\./i })).toBeVisible();

  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);

  await page.getByRole("button", { name: /^Dark$/i }).click();
  await expect(html).toHaveClass(/dark/);
});
