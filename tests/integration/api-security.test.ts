import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockAuth,
  mockHabitFindMany,
  mockHabitFindFirst,
  mockUserSettingsFindUnique,
  mockUserSettingsUpsert,
  mockTxFindUnique,
  mockTxFindFirst,
  mockTxDeleteMany,
  mockCategoryCount,
  mockSavingsGoalFindFirst,
  mockTransactionFn,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockHabitFindMany: vi.fn(),
  mockHabitFindFirst: vi.fn(),
  mockUserSettingsFindUnique: vi.fn(),
  mockUserSettingsUpsert: vi.fn(),
  mockTxFindUnique: vi.fn(),
  mockTxFindFirst: vi.fn(),
  mockTxDeleteMany: vi.fn(),
  mockCategoryCount: vi.fn(),
  mockSavingsGoalFindFirst: vi.fn(),
  mockTransactionFn: vi.fn(),
}));

vi.mock("@/auth", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/db", () => ({
  db: {
    habit: {
      findMany: mockHabitFindMany,
      findFirst: mockHabitFindFirst,
    },
    userSettings: {
      findUnique: mockUserSettingsFindUnique,
      upsert: mockUserSettingsUpsert,
    },
    financialTransaction: {
      findUnique: mockTxFindUnique,
      findFirst: mockTxFindFirst,
      deleteMany: mockTxDeleteMany,
    },
    financialCategory: {
      count: mockCategoryCount,
    },
    savingsGoal: {
      findFirst: mockSavingsGoalFindFirst,
    },
    $transaction: mockTransactionFn,
  },
}));

import { GET as getHabits } from "@/app/api/habits/route";
import { GET as getHabitById } from "@/app/api/habits/[id]/route";
import { PATCH as patchSettings } from "@/app/api/settings/route";
import {
  GET as getTransactions,
  POST as postTransaction,
} from "@/app/api/money/transactions/route";
import { POST as postContribution } from "@/app/api/money/savings/[id]/contributions/route";

describe("Integration: Authentication enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(null);
  });

  it("rejects unauthenticated requests with 401 across productivity, settings, and money routes", async () => {
    const req = new Request("http://localhost:3000/api/habits");
    expect((await getHabits(req)).status).toBe(401);
    expect(
      (
        await getHabitById(req, {
          params: Promise.resolve({ id: "hab_1" }),
        })
      ).status
    ).toBe(401);
    expect(
      (
        await patchSettings(
          new Request("http://localhost:3000/api/settings", {
            method: "PATCH",
            body: JSON.stringify({ moneyTrackerEnabled: true }),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await getTransactions(
          new Request("http://localhost:3000/api/money/transactions")
        )
      ).status
    ).toBe(401);
  });
});

describe("Integration: User data isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({
      user: { id: "user_A", email: "a@example.com", name: "User A" },
    });
    mockUserSettingsFindUnique.mockResolvedValue({
      timezone: "UTC",
      moneyTrackerEnabled: true,
    });
  });

  it("scopes habit queries strictly to authenticated userId and returns 404 for foreign habit IDs", async () => {
    mockHabitFindMany.mockResolvedValue([]);
    await getHabits(new Request("http://localhost:3000/api/habits"));

    expect(mockHabitFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: "user_A" }),
      })
    );

    mockHabitFindFirst.mockResolvedValue(null);
    const foreignRes = await getHabitById(
      new Request("http://localhost:3000/api/habits/hab_owned_by_B"),
      { params: Promise.resolve({ id: "hab_owned_by_B" }) }
    );
    expect(mockHabitFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "hab_owned_by_B", userId: "user_A" },
      })
    );
    expect(foreignRes.status).toBe(404);
  });
});

describe("Integration: Module toggle non-destructive behavior & financial safety", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({
      user: { id: "user_A", email: "a@example.com", name: "User A" },
    });
  });

  it("disables Money Tracker without deleting financial records and blocks Money APIs with 403", async () => {
    mockUserSettingsFindUnique.mockResolvedValue({
      userId: "user_A",
      moneyTrackerEnabled: true,
      dashboardFinanceWidgets: {},
    });
    mockUserSettingsUpsert.mockResolvedValue({
      userId: "user_A",
      moneyTrackerEnabled: false,
    });

    const patchRes = await patchSettings(
      new Request("http://localhost:3000/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moneyTrackerEnabled: false }),
      })
    );
    expect(patchRes.status).toBe(200);
    expect(mockTxDeleteMany).not.toHaveBeenCalled();

    // Subsequent Money API call sees moneyTrackerEnabled: false -> 403
    mockUserSettingsFindUnique.mockResolvedValue({
      moneyTrackerEnabled: false,
    });
    const blockedRes = await getTransactions(
      new Request("http://localhost:3000/api/money/transactions")
    );
    expect(blockedRes.status).toBe(403);
  });

  it("rejects duplicate transaction submission using idempotencyKey with 409", async () => {
    mockUserSettingsFindUnique.mockResolvedValue({
      moneyTrackerEnabled: true,
    });
    mockTxFindUnique.mockResolvedValue({
      id: "tx_existing",
      title: "Coffee",
      amount: "120.00",
      type: "EXPENSE",
      categoryId: "cmwqv5ule0000v2rkllj2mbmi",
      category: { name: "Food & Dining" },
      paymentMethod: "UPI",
      occurredAt: new Date("2026-12-04T08:00:00.000Z"),
      description: null,
      notes: null,
      createdAt: new Date("2026-12-04T08:00:00.000Z"),
      updatedAt: new Date("2026-12-04T08:00:00.000Z"),
    });

    const dupRes = await postTransaction(
      new Request("http://localhost:3000/api/money/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Coffee",
          amount: "120.00",
          type: "EXPENSE",
          categoryId: "cmwqv5ule0000v2rkllj2mbmi",
          paymentMethod: "UPI",
          occurredAt: "2026-12-04T08:00:00.000Z",
          idempotencyKey: "550e8400-e29b-41d4-a716-446655440000",
        }),
      })
    );

    expect(dupRes.status).toBe(409);
  });

  it("rejects savings goal withdrawal exceeding current balance with 400", async () => {
    mockUserSettingsFindUnique.mockResolvedValue({
      moneyTrackerEnabled: true,
    });
    mockTransactionFn.mockImplementation(
      async (cb: (tx: unknown) => Promise<void>) => {
        await cb({
          savingsGoal: {
            findFirst: async () => ({
              id: "sg_1",
              userId: "user_A",
              currentAmount: "100.00",
              targetAmount: "500.00",
            }),
          },
        });
      }
    );

    const res = await postContribution(
      new Request("http://localhost:3000/api/money/savings/sg_1/contributions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "WITHDRAWAL",
          amount: "250.00",
          date: "2026-12-04T10:00:00.000Z",
        }),
      }),
      { params: Promise.resolve({ id: "sg_1" }) }
    );

    expect(res.status).toBe(400);
  });
});
