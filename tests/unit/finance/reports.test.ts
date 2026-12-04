import { describe, it, expect, vi, beforeEach } from "vitest";
import Decimal from "decimal.js";

const { mockFindMany } = vi.hoisted(() => ({
  mockFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    financialTransaction: {
      findMany: mockFindMany,
    },
  },
}));

import { generateCSVReport } from "@/lib/finance/service";

describe("generateCSVReport", () => {
  beforeEach(() => {
    mockFindMany.mockReset();
  });

  it("formats headers, timezone dates, decimal amounts, and escapes CSV special characters", async () => {
    mockFindMany.mockResolvedValue([
      {
        title: 'Coffee, "Latte"',
        type: "EXPENSE",
        amount: new Decimal("250.50"),
        paymentMethod: "UPI",
        occurredAt: new Date("2026-12-01T19:00:00.000Z"), // Dec 2 00:30 in IST
        description: "Morning cafe",
        notes: "Line 1\nLine 2",
        category: { name: "Food & Dining" },
      },
    ]);

    const csv = await generateCSVReport(
      "user_1",
      {
        from: new Date(2026, 11, 1),
        to: new Date(2026, 11, 31),
      },
      "ALL",
      "Asia/Kolkata",
      "INR"
    );

    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(
      "Date,Title,Type,Category,Amount (INR),Payment Method,Description,Notes"
    );
    // Verify UTC 19:00 Dec 1 converts to local IST 2026-12-02 and RFC-4180 escaping works
    expect(csv).toContain("2026-12-02");
    expect(csv).toContain('"Coffee, ""Latte"""');
    expect(csv).toContain("250.50");
    expect(csv).toContain('"Line 1\nLine 2"');
  });

  it("filters by transaction type when INCOME or EXPENSE is specified", async () => {
    mockFindMany.mockResolvedValue([]);

    await generateCSVReport(
      "user_1",
      {
        from: new Date(2026, 11, 1),
        to: new Date(2026, 11, 31),
      },
      "INCOME",
      "UTC",
      "USD"
    );

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: "user_1",
          type: "INCOME",
        }),
      })
    );
  });
});
