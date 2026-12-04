/**
 * CONSISTENCY OS — Development Seed Script
 *
 * Creates realistic test data for local development.
 * Run with: pnpm db:seed
 *
 * WARNING: This script is for DEVELOPMENT ONLY.
 * Do NOT run against a production database.
 *
 * Test credentials:
 *   Email:    test@consistency.dev
 *   Password: Test@12345
 */

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORIES,
} from "../lib/finance/categories";
import { subDays, addDays, startOfDay, format, subMonths } from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import { randomUUID } from "crypto";

const db = new PrismaClient();

const IST = "Asia/Kolkata";

/** Convert a local IST date string to a UTC Date for database storage */
function istDate(localDateStr: string, hour = 12, minute = 0): Date {
  const [year, month, day] = localDateStr.split("-").map(Number);
  return fromZonedTime(new Date(year, month - 1, day, hour, minute, 0), IST);
}

/** Today's date in YYYY-MM-DD format (IST) */
function today(): string {
  return format(new Date(), "yyyy-MM-dd");
}

/** N days ago in YYYY-MM-DD format (IST) */
function daysAgo(n: number): string {
  return format(subDays(new Date(), n), "yyyy-MM-dd");
}

/** N days from now in YYYY-MM-DD format */
function daysFromNow(n: number): string {
  return format(addDays(new Date(), n), "yyyy-MM-dd");
}

async function main() {
  console.log("🌱 Starting development seed...");

  // ============================================================
  // CLEAN EXISTING TEST DATA
  // ============================================================
  const existing = await db.user.findUnique({
    where: { email: "test@consistency.dev" },
    select: { id: true },
  });

  if (existing) {
    console.log("  Cleaning existing test user data...");
    // Cascade deletes handle related records
    await db.user.delete({ where: { id: existing.id } });
  }

  // ============================================================
  // 1. CREATE TEST USER
  // ============================================================
  const passwordHash = await bcrypt.hash("Test@12345", 12);

  const user = await db.user.create({
    data: {
      name: "Consistency User",
      email: "test@consistency.dev",
      emailVerified: new Date(),
      password: passwordHash,
    },
  });
  console.log(`  ✅ Created user: ${user.email} (id: ${user.id})`);

  // ============================================================
  // 2. CREATE USER SETTINGS
  // ============================================================
  await db.userSettings.create({
    data: {
      userId: user.id,
      moneyTrackerEnabled: true,
      currency: "INR",
      timezone: IST,
      budgetWarningThreshold: 80,
      dashboardFinanceWidgets: {
        monthlyIncome: true,
        monthlyExpenses: true,
        balance: true,
        savings: true,
        miniChart: true,
      },
    },
  });
  console.log("  ✅ Created user settings");

  // ============================================================
  // 3. CREATE HABITS WITH SCHEDULES
  // ============================================================
  const habitData = [
    { name: "Morning Meditation", description: "10 minutes of mindfulness", color: "#29D5F2", icon: "Brain", days: [-1] },
    { name: "Exercise", description: "30 minutes of physical activity", color: "#37D99A", icon: "Dumbbell", days: [1, 2, 3, 4, 5] },
    { name: "Read", description: "Read for at least 20 minutes", color: "#9370FF", icon: "BookOpen", days: [-1] },
    { name: "Journal", description: "Write in my journal", color: "#367CF7", icon: "PenLine", days: [-1] },
    { name: "No Social Media", description: "Stay off social media", color: "#F97316", icon: "Smartphone", days: [1, 2, 3, 4, 5] },
  ];

  const habits = [];
  for (const h of habitData) {
    const habit = await db.habit.create({
      data: {
        userId: user.id,
        name: h.name,
        description: h.description,
        color: h.color,
        icon: h.icon,
        isActive: true,
        schedules: {
          create: h.days.map((dayOfWeek) => ({ dayOfWeek })),
        },
      },
    });
    habits.push(habit);
  }
  console.log(`  ✅ Created ${habits.length} habits`);

  // ============================================================
  // 4. HABIT COMPLETIONS (last 14 days — simulating streaks)
  // ============================================================
  const completionDays = Array.from({ length: 14 }, (_, i) => daysAgo(i));
  let completionCount = 0;

  for (const habit of habits.slice(0, 3)) {
    for (const dateStr of completionDays.slice(0, 10)) {
      await db.habitCompletion.upsert({
        where: {
          habitId_completedOn: {
            habitId: habit.id,
            completedOn: istDate(dateStr, 0, 0),
          },
        },
        create: {
          habitId: habit.id,
          userId: user.id,
          completedOn: istDate(dateStr, 0, 0),
          note: null,
        },
        update: {},
      });
      completionCount++;
    }
  }
  console.log(`  ✅ Created ${completionCount} habit completions`);

  // ============================================================
  // 5. GOALS
  // ============================================================
  const goals = await db.$transaction([
    db.goal.create({
      data: {
        userId: user.id,
        title: "Build a consistent morning routine",
        description: "Wake up at 6am, meditate, exercise, and journal every weekday for 30 days.",
        type: "PERSONAL",
        status: "IN_PROGRESS",
        dueDate: istDate(daysFromNow(30)),
      },
    }),
    db.goal.create({
      data: {
        userId: user.id,
        title: "Read 2 books this month",
        description: "Complete two non-fiction books by end of month.",
        type: "WEEKLY",
        status: "IN_PROGRESS",
        dueDate: istDate(daysFromNow(10)),
      },
    }),
    db.goal.create({
      data: {
        userId: user.id,
        title: "Save ₹50,000 this year",
        description: "Long-term savings goal for emergency fund.",
        type: "LONGTERM",
        status: "IN_PROGRESS",
        dueDate: istDate(daysFromNow(120)),
      },
    }),
  ]);
  console.log(`  ✅ Created ${goals.length} goals`);

  // Link habit to goal
  await db.goalHabit.create({
    data: {
      goalId: goals[0].id,
      habitId: habits[0].id, // Morning Meditation
    },
  });

  // ============================================================
  // 6. SCHEDULE ITEMS (current week)
  // ============================================================
  const scheduleData = [
    { title: "Team standup", desc: "Daily team sync", hour: 10, minute: 0, durationHours: 0.5, daysAgoN: 0 },
    { title: "Deep work block", desc: "Focus time — no interruptions", hour: 11, minute: 0, durationHours: 2, daysAgoN: 0 },
    { title: "Lunch", desc: null, hour: 13, minute: 0, durationHours: 1, daysAgoN: 0 },
    { title: "Code review", desc: "Review PRs", hour: 15, minute: 0, durationHours: 1, daysAgoN: 0 },
    { title: "Evening walk", desc: "30 min walk", hour: 18, minute: 30, durationHours: 0.5, daysAgoN: 0 },
    { title: "Project planning", desc: "Plan tasks for next sprint", hour: 9, minute: 0, durationHours: 1, daysAgoN: 1 },
    { title: "Gym session", desc: null, hour: 7, minute: 0, durationHours: 1, daysAgoN: 1 },
    { title: "Weekly review", desc: "Review goals and habits from the week", hour: 17, minute: 0, durationHours: 1, daysAgoN: 2 },
    { title: "Learning — Next.js", desc: "Complete course module", hour: 20, minute: 0, durationHours: 1.5, daysAgoN: 2 },
    { title: "Doctor appointment", desc: "Annual checkup", hour: 11, minute: 30, durationHours: 1, daysAgoN: 3 },
  ];

  for (const s of scheduleData) {
    const dateStr = daysAgo(s.daysAgoN);
    const startTime = istDate(dateStr, s.hour, s.minute);
    const endTime = new Date(startTime.getTime() + s.durationHours * 3600 * 1000);
    await db.scheduleItem.create({
      data: {
        userId: user.id,
        title: s.title,
        description: s.desc,
        date: istDate(dateStr, 0, 0),
        startTime,
        endTime,
        isCompleted: s.daysAgoN > 0,
      },
    });
  }
  console.log(`  ✅ Created ${scheduleData.length} schedule items`);

  // ============================================================
  // 7. JOURNAL ENTRIES (last 5 days)
  // ============================================================
  const journalEntries = [
    { daysAgoN: 0, mood: "Focused", content: "Great productive day today. Completed the morning routine and had a solid deep work session. Feeling energised and on track with my goals." },
    { daysAgoN: 1, mood: "Reflective", content: "Reviewed my progress this week. The meditation habit is really sticking — this is day 10 in a row. Reading before bed has been helping me sleep better too." },
    { daysAgoN: 2, mood: "Motivated", content: "Had a great gym session in the morning. Finished the weekly review and set clear priorities for next week. The savings goal feels achievable if I keep tracking expenses." },
    { daysAgoN: 3, mood: "Tired", content: "Longer day than expected. Doctor appointment ran over. Still managed to complete the morning habits though. Rest is important — going to sleep earlier tonight." },
    { daysAgoN: 4, mood: "Grateful", content: "Quiet Sunday. Spent time reading and journalling. Grateful for the progress made this week. Small consistent steps really do add up." },
  ];

  for (const entry of journalEntries) {
    const dateStr = daysAgo(entry.daysAgoN);
    await db.journalEntry.upsert({
      where: {
        userId_date: {
          userId: user.id,
          date: istDate(dateStr, 0, 0),
        },
      },
      create: {
        userId: user.id,
        content: entry.content,
        mood: entry.mood,
        date: istDate(dateStr, 0, 0),
      },
      update: {},
    });
  }
  console.log(`  ✅ Created ${journalEntries.length} journal entries`);

  // ============================================================
  // 8. FINANCIAL CATEGORIES (default set)
  // ============================================================
  const incomeCategories = await db.$transaction(
    DEFAULT_INCOME_CATEGORIES.map((name) =>
      db.financialCategory.upsert({
        where: { userId_name_type: { userId: user.id, name, type: "INCOME" } },
        create: { userId: user.id, name, type: "INCOME", isDefault: true },
        update: {},
      })
    )
  );

  const expenseCategories = await db.$transaction(
    DEFAULT_EXPENSE_CATEGORIES.map((name) =>
      db.financialCategory.upsert({
        where: { userId_name_type: { userId: user.id, name, type: "EXPENSE" } },
        create: { userId: user.id, name, type: "EXPENSE", isDefault: true },
        update: {},
      })
    )
  );

  const categoryByName = new Map<string, { id: string; name: string }>([
    ...incomeCategories.map((c) => [c.name, c] as [string, typeof c]),
    ...expenseCategories.map((c) => [c.name, c] as [string, typeof c]),
  ]);
  console.log(`  ✅ Seeded ${incomeCategories.length + expenseCategories.length} financial categories`);

  // ============================================================
  // 9. FINANCIAL TRANSACTIONS (3 months of realistic data)
  // ============================================================
  const transactions = [
    // This month income
    { title: "November Salary", amount: "75000.00", type: "INCOME" as const, category: "Salary", payment: "BANK_TRANSFER" as const, daysAgoN: 2 },
    { title: "Freelance project — UI design", amount: "15000.00", type: "INCOME" as const, category: "Freelance", payment: "UPI" as const, daysAgoN: 5 },

    // This month expenses
    { title: "Monthly rent", amount: "18000.00", type: "EXPENSE" as const, category: "Housing & Rent", payment: "BANK_TRANSFER" as const, daysAgoN: 1 },
    { title: "Groceries — BigBasket", amount: "3200.00", type: "EXPENSE" as const, category: "Groceries", payment: "UPI" as const, daysAgoN: 3 },
    { title: "Zomato — dinner", amount: "680.00", type: "EXPENSE" as const, category: "Food & Dining", payment: "UPI" as const, daysAgoN: 0 },
    { title: "Electricity bill", amount: "1850.00", type: "EXPENSE" as const, category: "Utilities", payment: "UPI" as const, daysAgoN: 4 },
    { title: "Gym membership", amount: "2500.00", type: "EXPENSE" as const, category: "Healthcare", payment: "CREDIT_CARD" as const, daysAgoN: 5 },
    { title: "Spotify + Netflix bundle", amount: "899.00", type: "EXPENSE" as const, category: "Subscriptions", payment: "CREDIT_CARD" as const, daysAgoN: 6 },

    // Last month
    { title: "October Salary", amount: "75000.00", type: "INCOME" as const, category: "Salary", payment: "BANK_TRANSFER" as const, daysAgoN: 32 },
    { title: "October groceries", amount: "2900.00", type: "EXPENSE" as const, category: "Groceries", payment: "UPI" as const, daysAgoN: 35 },
    { title: "Weekend trip fuel", amount: "1200.00", type: "EXPENSE" as const, category: "Transportation", payment: "CASH" as const, daysAgoN: 38 },
    { title: "New running shoes", amount: "4999.00", type: "EXPENSE" as const, category: "Shopping", payment: "CREDIT_CARD" as const, daysAgoN: 40 },
    { title: "October rent", amount: "18000.00", type: "EXPENSE" as const, category: "Housing & Rent", payment: "BANK_TRANSFER" as const, daysAgoN: 31 },

    // Two months ago
    { title: "September Salary", amount: "75000.00", type: "INCOME" as const, category: "Salary", payment: "BANK_TRANSFER" as const, daysAgoN: 62 },
    { title: "Freelance — React dashboard", amount: "20000.00", type: "INCOME" as const, category: "Freelance", payment: "BANK_TRANSFER" as const, daysAgoN: 65 },
    { title: "September rent", amount: "18000.00", type: "EXPENSE" as const, category: "Housing & Rent", payment: "BANK_TRANSFER" as const, daysAgoN: 61 },
    { title: "Annual health checkup", amount: "3500.00", type: "EXPENSE" as const, category: "Healthcare", payment: "DEBIT_CARD" as const, daysAgoN: 68 },
    { title: "Online course — System Design", amount: "4999.00", type: "EXPENSE" as const, category: "Education", payment: "CREDIT_CARD" as const, daysAgoN: 70 },
  ];

  for (const tx of transactions) {
    const cat = categoryByName.get(tx.category);
    if (!cat) {
      console.warn(`  ⚠️ Category not found: ${tx.category} — skipping`);
      continue;
    }
    await db.financialTransaction.create({
      data: {
        userId: user.id,
        title: tx.title,
        amount: tx.amount,
        type: tx.type,
        categoryId: cat.id,
        paymentMethod: tx.payment,
        occurredAt: istDate(daysAgo(tx.daysAgoN), 14, 0),
        idempotencyKey: randomUUID(),
      },
    });
  }
  console.log(`  ✅ Created ${transactions.length} financial transactions`);

  // ============================================================
  // 10. BUDGETS (current month)
  // ============================================================
  const currentPeriod = format(new Date(), "yyyy-MM");
  const foodCat = categoryByName.get("Food & Dining");
  const housingCat = categoryByName.get("Housing & Rent");

  // Overall monthly budget (no categoryId = overall budget for the period)
  // Prisma requires findFirst+create pattern for nullable unique fields
  const existingOverallBudget = await db.budget.findFirst({
    where: { userId: user.id, period: currentPeriod, categoryId: null },
  });
  if (!existingOverallBudget) {
    await db.budget.create({
      data: { userId: user.id, period: currentPeriod, categoryId: null, limitAmount: "60000.00" },
    });
  }

  // Food & Dining budget
  if (foodCat) {
    await db.budget.upsert({
      where: { userId_period_categoryId: { userId: user.id, period: currentPeriod, categoryId: foodCat.id } },
      create: { userId: user.id, period: currentPeriod, categoryId: foodCat.id, limitAmount: "5000.00", warningThreshold: 75 },
      update: {},
    });
  }

  // Housing & Rent budget
  if (housingCat) {
    await db.budget.upsert({
      where: { userId_period_categoryId: { userId: user.id, period: currentPeriod, categoryId: housingCat.id } },
      create: { userId: user.id, period: currentPeriod, categoryId: housingCat.id, limitAmount: "20000.00" },
      update: {},
    });
  }
  console.log("  ✅ Created budgets for current month");

  // ============================================================
  // 11. SAVINGS GOAL WITH CONTRIBUTIONS
  // ============================================================
  const savingsGoal = await db.savingsGoal.create({
    data: {
      userId: user.id,
      name: "Emergency Fund",
      targetAmount: "100000.00",
      currentAmount: "35000.00",
      targetDate: istDate(daysFromNow(180)),
      description: "6-month emergency fund. Target: ₹1,00,000.",
    },
  });

  // Add contribution history
  const contributions = [
    { type: "CONTRIBUTION" as const, amount: "10000.00", daysAgoN: 90, note: "Initial deposit" },
    { type: "CONTRIBUTION" as const, amount: "10000.00", daysAgoN: 60, note: "Monthly contribution" },
    { type: "CONTRIBUTION" as const, amount: "8000.00", daysAgoN: 30, note: "Monthly contribution" },
    { type: "WITHDRAWAL" as const, amount: "3000.00", daysAgoN: 20, note: "Emergency car repair" },
    { type: "CONTRIBUTION" as const, amount: "10000.00", daysAgoN: 5, note: "Monthly contribution" },
  ];

  for (const c of contributions) {
    await db.savingsContribution.create({
      data: {
        savingsGoalId: savingsGoal.id,
        type: c.type,
        amount: c.amount,
        date: istDate(daysAgo(c.daysAgoN)),
        note: c.note,
      },
    });
  }
  console.log("  ✅ Created savings goal with contribution history");

  // ============================================================
  // DONE
  // ============================================================
  console.log("\n✅ Seed complete!");
  console.log("─────────────────────────────────────────────");
  console.log("  Test login:");
  console.log("    Email:    test@consistency.dev");
  console.log("    Password: Test@12345");
  console.log("─────────────────────────────────────────────\n");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
