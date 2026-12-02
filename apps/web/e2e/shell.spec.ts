import { expect, test } from "@playwright/test";

test("renders Burgundy Luxe shell and toggles theme", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: /LifeOS — Your Life, Organized\./i }),
  ).toBeVisible();

  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);

  await page.getByRole("button", { name: /^Dark$/i }).click();
  await expect(html).toHaveClass(/dark/);
});

test("redirects unauthenticated visitors from protected /settings and /dashboard to /login", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/login\?next=%2Fsettings/);
  await expect(page.getByRole("heading", { name: /Sign in to LifeOS/i })).toBeVisible();

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  await expect(page.getByRole("heading", { name: /Sign in to LifeOS/i })).toBeVisible();
});
