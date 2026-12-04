import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

const ROOT = process.cwd();

describe("PWA Manifest & Icons", () => {
  it("defines valid standalone PWA manifest with required icons and shortcuts", () => {
    const raw = readFileSync(join(ROOT, "app", "manifest.json"), "utf8");
    const manifest = JSON.parse(raw) as {
      name: string;
      short_name: string;
      display: string;
      start_url: string;
      theme_color: string;
      background_color: string;
      icons: { src: string; sizes: string; purpose?: string }[];
    };

    expect(manifest.name).toBe("CONSISTENCY OS");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/dashboard");
    expect(manifest.theme_color).toBe("#080A0D");
    expect(manifest.background_color).toBe("#080A0D");

    const srcs = manifest.icons.map((i) => i.src);
    expect(srcs).toContain("/icons/icon-192.png");
    expect(srcs).toContain("/icons/icon-512.png");
    expect(srcs).toContain("/icons/icon-maskable-512.png");

    for (const icon of manifest.icons) {
      const diskPath = join(ROOT, "public", icon.src.replace(/^\//, ""));
      expect(existsSync(diskPath)).toBe(true);
    }
    expect(
      existsSync(join(ROOT, "public", "icons", "apple-touch-icon.png"))
    ).toBe(true);
  });
});

describe("Service Worker security rules", () => {
  it("forces NetworkOnly for auth, money, settings, profile, and mutations before defaultCache", () => {
    const swSource = readFileSync(join(ROOT, "app", "sw.ts"), "utf8");

    expect(swSource).toContain("new NetworkOnly()");
    expect(swSource).toContain('"/api/auth/"');
    expect(swSource).toContain('"/api/money/"');
    expect(swSource).toContain('"/api/settings"');
    expect(swSource).toContain('"/api/profile"');
    expect(swSource).toContain('"/offline"');
    expect(swSource).toContain("SKIP_WAITING");
    expect(swSource).toContain("CLEAR_CACHES");
    expect(swSource).toContain("runtimeCaching: [...securityRules, ...defaultCache]");
  });
});
