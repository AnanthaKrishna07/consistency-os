import { test, expect, type Page } from "@playwright/test";

async function signInAsSeedUser(page: Page) {
  await page.goto("/login");
  await page.fill("#email", "test@consistency.dev");
  await page.fill("#password", "Test@12345");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 20_000 });
}

test.describe("Auth & Productivity Module", () => {
  test("redirects unauthenticated dashboard request to login", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
    await expect(
      page.getByRole("heading", { name: "Welcome back" })
    ).toBeVisible();
  });

  test("signs in and navigates all Productivity views cleanly", async ({
    page,
    isMobile,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await signInAsSeedUser(page);
    await page.waitForLoadState("networkidle");

    await expect(page.getByText("Today's Habits")).toBeVisible();
    await expect(page.getByText("7-Day Consistency")).toBeVisible();

    if (isMobile) {
      await expect(page.locator("header")).toBeVisible();
      await expect(page.locator("nav").last()).toBeVisible();
    } else {
      await expect(page.locator("aside")).toBeVisible();
    }

    const routes: { path: string; heading: string }[] = [
      { path: "/habits", heading: "Habits" },
      { path: "/schedule", heading: "Schedule" },
      { path: "/goals", heading: "Goals" },
      { path: "/calendar", heading: "Calendar" },
      { path: "/journal", heading: "Personal Journal" },
      { path: "/analytics", heading: "Productivity Analytics" },
    ];

    for (const route of routes) {
      await page.goto(route.path, { waitUntil: "networkidle" });
      await expect(
        page.getByRole("heading", { name: route.heading })
      ).toBeVisible();
    }

    expect(errors).toEqual([]);
  });
});
