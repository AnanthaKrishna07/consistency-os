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
    browserName,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await signInAsSeedUser(page);
    await page.waitForLoadState("networkidle");

    await expect(page.getByText("Today's Habits")).toBeVisible();
    await expect(page.getByText("7-Day Consistency")).toBeVisible();

    if (isMobile) {
      await expect(page.locator("header")).toBeVisible();
      const mobileNav = page.locator('nav[aria-label="Mobile navigation"]');
      await expect(mobileNav).toBeVisible();
      await expect(mobileNav.getByText("Journal")).toHaveCount(0);

      // Verify hamburger drawer opens, shows sections, navigates to Journal, and closes
      await page.getByRole("button", { name: "Open navigation menu" }).click();
      const drawer = page.locator("#mobile-navigation-drawer");
      await expect(drawer).toBeVisible();
      await expect(drawer.getByText("Daily Activities")).toBeVisible();
      await drawer.locator('a[href="/journal"]').click();
      await page.waitForURL("**/journal", { timeout: 15_000 });
      await expect(drawer).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Personal Journal" })
      ).toBeVisible();
      await page.waitForLoadState("networkidle");
    } else {
      const aside = page.locator("aside");
      await expect(aside).toBeVisible();
      await expect(aside.getByText("Daily Activities")).toBeVisible();
      await expect(aside.getByText("Goals & Progress")).toBeVisible();
      await expect(aside.getByText("Account")).toBeVisible();

      // Verify sidebar collapse and expand behavior
      const collapseBtn = aside.getByRole("button", {
        name: "Collapse sidebar",
      });
      await expect(collapseBtn).toBeVisible();
      await collapseBtn.click();
      await expect(
        aside.getByRole("button", { name: "Expand sidebar" })
      ).toBeVisible();
      await aside.getByRole("button", { name: "Expand sidebar" }).click();
      await expect(
        aside.getByRole("button", { name: "Collapse sidebar" })
      ).toBeVisible();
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

      const overflowMetrics = await page.evaluate(() => {
        const main = document.querySelector("main");
        return {
          docOverflow:
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
          mainOverflow: main ? main.scrollWidth > main.clientWidth : false,
        };
      });
      expect(overflowMetrics.mainOverflow).toBe(false);
      if (browserName !== "webkit") {
        expect(overflowMetrics.docOverflow).toBe(false);
      }
    }

    // Exercise the redesigned Habits CRUD + full-colour card + weekly calendar flow
    await page.goto("/habits", { waitUntil: "networkidle" });
    await expect(
      page.getByText("Build small habits. Stay consistent.")
    ).toBeVisible();
    await expect(page.getByText(/Today's Progress:/)).toBeVisible();

    const tempHabitName = `E2E Hydration ${Date.now()}`;
    await page.getByRole("button", { name: "New Habit" }).first().click();
    await page.fill("#habit-name", tempHabitName);
    await page.getByRole("button", { name: /Select Ocean Blue/ }).click();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/habits") &&
          res.request().method() === "POST"
      ),
      page.getByRole("button", { name: "Create Habit" }).click(),
    ]);

    const createdCard = page.locator("article", { hasText: tempHabitName });
    await expect(createdCard).toBeVisible();
    // Ocean Blue #38BDF8 = rgb(56, 189, 248) applied across the full card background
    await expect(createdCard).toHaveCSS(
      "background-color",
      "rgb(56, 189, 248)"
    );

    // Open Habit Details and verify streamlined 2-stat + Weekly Calendar view
    await createdCard.getByText(tempHabitName, { exact: true }).click();
    await expect(page).toHaveURL(/\/habits\/.+/);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Current Streak")).toBeVisible();
    await expect(page.getByText("30-Day Completion")).toBeVisible();
    await expect(page.getByText("Weekly Calendar")).toBeVisible();
    await expect(page.getByText("Longest Streak")).toHaveCount(0);

    // Return to Overview and clean up the temporary E2E habit via the 3-dot menu
    await page.goto("/habits", { waitUntil: "networkidle" });
    const cleanupCard = page.locator("article", { hasText: tempHabitName });
    await cleanupCard
      .getByRole("button", { name: `Options for ${tempHabitName}` })
      .click();
    await page.getByRole("menuitem", { name: "Delete Habit" }).click();
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/habits/") &&
          res.request().method() === "DELETE"
      ),
      page
        .getByRole("dialog")
        .getByRole("button", { name: "Delete Habit" })
        .click(),
    ]);
    await expect(cleanupCard).toHaveCount(0);

    const runtimeErrors = errors.filter(
      (msg) => !msg.includes("?_rsc=")
    );
    expect(runtimeErrors).toEqual([]);
  });
});
