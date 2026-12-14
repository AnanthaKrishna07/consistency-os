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
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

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
      await page.goto(route.path, { waitUntil: "networkidle" });
      await expect(
        page.getByRole("heading", { name: route.heading })
      ).toBeVisible();
      const mainOverflow = await page.evaluate(() => {
        const main = document.querySelector("main");
        return main ? main.scrollWidth > main.clientWidth : false;
      });
      expect(mainOverflow).toBe(false);
    }

    // Verify simplified Money Overview UX + MoneyNav 4 destinations + Transaction Add/Delete roundtrip
    await page.goto("/money", { waitUntil: "networkidle" });
    await expect(page.getByText("Your personal money overview.")).toBeVisible();
    await expect(page.getByText("Money Received", { exact: true })).toBeVisible();
    await expect(page.getByText("Money Spent", { exact: true })).toBeVisible();
    await expect(page.getByText("Remaining Budget", { exact: true })).toBeVisible();
    await expect(page.getByText("Total Savings", { exact: true })).toBeVisible();

    const moneyNav = page.locator('nav[aria-label="Money Tracker navigation"]');
    await expect(moneyNav.getByText("Home")).toBeVisible();
    await expect(moneyNav.getByText("Transactions")).toBeVisible();
    await expect(moneyNav.getByText("Budgets")).toBeVisible();
    await expect(moneyNav.getByText("More")).toBeVisible();

    const tempTitle = `E2E Coffee ${Date.now()}`;
    await page.getByRole("button", { name: "Add transaction" }).last().click();
    await page.fill("#tx-amount", "150");
    await page.fill("#tx-title", tempTitle);
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/money/transactions") &&
          res.request().method() === "POST"
      ),
      page.getByRole("button", { name: "Save Transaction", exact: true }).click(),
    ]);
    await page.waitForLoadState("networkidle");

    const txRow = page.getByRole("button", { name: new RegExp(tempTitle) });
    await expect(txRow).toBeVisible();
    await txRow.click();
    await page.getByRole("button", { name: "Delete transaction", exact: true }).click();
    const confirmDeleteBtn = page.getByRole("button", {
      name: "Delete Transaction",
      exact: true,
    });
    await expect(confirmDeleteBtn).toBeVisible();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/money/transactions/") &&
          res.request().method() === "DELETE"
      ),
      confirmDeleteBtn.click(),
    ]);
    await expect(txRow).toHaveCount(0);
    await page.waitForLoadState("networkidle");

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

    const runtimeErrors = errors.filter(
      (msg) => !msg.includes("?_rsc=")
    );
    expect(runtimeErrors).toEqual([]);
  });
});
