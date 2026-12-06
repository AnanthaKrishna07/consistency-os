import { test, expect, type Page } from "@playwright/test";

async function signInAsSeedUser(page: Page) {
  await page.goto("/login");
  await page.fill("#email", "test@consistency.dev");
  await page.fill("#password", "Test@12345");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 20_000 });
}

test.describe("Money Tracker & Non-Destructive Module Toggle", () => {
  test("renders Money Tracker views and enforces server-side module gating", async ({
    page,
    isMobile,
  }) => {
    await signInAsSeedUser(page);

    // Ensure Money Tracker is enabled first
    await page.goto("/settings/modules");
    const toggle = page.getByRole("switch", {
      name: "Toggle Money Tracker module",
    });
    await expect(toggle).toBeVisible();

    if ((await toggle.getAttribute("data-state")) !== "checked") {
      await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes("/api/settings") &&
            res.request().method() === "PATCH"
        ),
        toggle.click(),
      ]);
      await expect(toggle).toHaveAttribute("data-state", "checked");
      await expect(page.locator('a[href="/money"]')).toHaveCount(1);
    }

    if (isMobile) {
      const navLabels = await page
        .locator('nav[aria-label="Mobile navigation"] a')
        .allInnerTexts();
      expect(navLabels).toEqual(["Home", "Habit", "Money", "Goal", "Settings"]);
    } else {
      await expect(page.getByText("Money Management")).toBeVisible();
      await expect(
        page.locator('aside a[href="/money/transactions"]')
      ).toHaveCount(1);
    }

    const moneyRoutes: { path: string; heading: string }[] = [
      { path: "/money", heading: "Money Tracker" },
      { path: "/money/transactions", heading: "Transactions" },
      { path: "/money/categories", heading: "Financial Categories" },
      { path: "/money/budgets", heading: "Budgets" },
      { path: "/money/savings", heading: "Savings Goals" },
      { path: "/money/analytics", heading: "Financial Analytics" },
      { path: "/money/reports", heading: "Financial Reports & Exports" },
    ];

    for (const route of moneyRoutes) {
      await page.goto(route.path);
      await expect(
        page.getByRole("heading", { name: route.heading })
      ).toBeVisible();
    }

    // Disable Money Tracker and wait for server-refreshed nav to hide Money links
    await page.goto("/settings/modules");
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/settings") &&
          res.request().method() === "PATCH"
      ),
      toggle.click(),
    ]);
    await expect(toggle).toHaveAttribute("data-state", "unchecked");
    await expect(page.locator('a[href="/money"]')).toHaveCount(0);
    await expect(page.locator('a[href="/money/transactions"]')).toHaveCount(0);
    await page.waitForLoadState("networkidle");

    if (isMobile) {
      const navLabels = await page
        .locator('nav[aria-label="Mobile navigation"] a')
        .allInnerTexts();
      expect(navLabels).toEqual(["Home", "Habit", "Goal", "Settings"]);
    }

    await page.goto("/money/transactions");
    await expect(page).toHaveURL(/\/settings\/modules\?from=money/);
    await expect(page.getByText("Money Tracker is disabled")).toBeVisible();

    // Restore Money Tracker ON and wait for server-refreshed nav to show Money links
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/settings") &&
          res.request().method() === "PATCH"
      ),
      toggle.click(),
    ]);
    await expect(toggle).toHaveAttribute("data-state", "checked");
    await expect(page.locator('a[href="/money"]')).toHaveCount(1);
    await page.waitForLoadState("networkidle");

    await page.goto("/money/transactions");
    await expect(
      page.getByRole("heading", { name: "Transactions" })
    ).toBeVisible();
    await expect(page.getByText("matching transactions")).toBeVisible();
  });
});
