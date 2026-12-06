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

    expect(errors).toEqual([]);
  });
});
