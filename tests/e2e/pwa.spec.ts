import { test, expect } from "@playwright/test";

test.describe("PWA Manifest, Service Worker, Icons & Offline Page", () => {
  test("serves valid manifest.json, sw.js, icons, and offline fallback", async ({
    page,
    request,
  }) => {
    const manifestRes = await request.get("/manifest.json");
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as {
      name: string;
      display: string;
      start_url: string;
      icons: { src: string }[];
    };
    expect(manifest.name).toBe("CONSISTENCY OS");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/dashboard");

    for (const icon of manifest.icons) {
      const iconRes = await request.get(icon.src);
      expect(iconRes.status()).toBe(200);
    }

    const swRes = await request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    const swBody = await swRes.text();
    expect(swBody).toContain("/api/money/");
    expect(swBody).toContain("/api/auth/");

    await page.goto("/offline");
    await expect(
      page.getByRole("heading", { name: "You're Offline" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Try Again" })
    ).toBeVisible();
  });
});
