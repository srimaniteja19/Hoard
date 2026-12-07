import { describe, expect, it } from "vitest";
import {
  computeEnergyBudget,
  detectOmnibarIntent,
  findNextSubscriptionRenewal,
  formatCurrencyShort,
  parseQuickExpense,
  parseScrapPreview,
  type HomeBentoTodo,
} from "./bentoModel";

describe("bentoModel", () => {
  it("detects smart omnibar intents cleanly", () => {
    expect(detectOmnibarIntent("https://example.com/post").kind).toBe("bookmark");
    expect(detectOmnibarIntent("/todo call dentist ~15m").kind).toBe("todo");
    expect(detectOmnibarIntent("/til sqlite wal is fast").kind).toBe("til");
    expect(detectOmnibarIntent("/gotcha null indexes").kind).toBe("til");
    expect(detectOmnibarIntent("/scratch check deploy logs").kind).toBe("scratch");
    expect(detectOmnibarIntent("$14.50 coffee").kind).toBe("expense");
    expect(detectOmnibarIntent("18 lunch bowl").kind).toBe("expense");
    expect(detectOmnibarIntent("drizzle orm").kind).toBe("search");
  });

  it("parses quick expenses with category hints", () => {
    expect(parseQuickExpense("$14.50 iced coffee")).toEqual({
      amount: 14.5,
      note: "iced coffee",
      category: "food",
    });
    expect(parseQuickExpense("22 uber home")).toEqual({
      amount: 22,
      note: "uber home",
      category: "transport",
    });
    expect(parseQuickExpense("$9")).toEqual({
      amount: 9,
      note: "Quick spend",
      category: "misc",
    });
    expect(parseQuickExpense("coffee")).toBeNull();
    expect(parseQuickExpense("-5 test")).toBeNull();
  });

  it("computes 4-hour energy budget across todos and rituals", () => {
    const todos: HomeBentoTodo[] = [
      { id: "1", title: "Deep work", energy: "DEEP", estimatedMinutes: 90, state: "OPEN", dueDate: "2026-12-07", isOverdue: false, isRitual: false },
      { id: "2", title: "Done task", energy: "DEEP", estimatedMinutes: 60, state: "DONE", dueDate: "2026-12-07", isOverdue: false, isRitual: false },
      { id: "3", title: "Email", energy: "SHALLOW", estimatedMinutes: 30, state: "OPEN", dueDate: "2026-12-07", isOverdue: false, isRitual: false },
      { id: "4", title: "Post office", energy: "ERRAND", estimatedMinutes: 20, state: "OPEN", dueDate: "2026-12-07", isOverdue: false, isRitual: false },
    ];
    const rituals: HomeBentoTodo[] = [
      { id: "r1", title: "Walk", energy: "SHALLOW", estimatedMinutes: 25, state: "OPEN", dueDate: "2026-12-07", isOverdue: false, isRitual: true },
      { id: "r2", title: "Read", energy: "SHALLOW", estimatedMinutes: 20, state: "DONE", dueDate: "2026-12-07", isOverdue: false, isRitual: true },
    ];

    const stats = computeEnergyBudget(todos, rituals, 240);
    expect(stats.deep).toBe(90);
    expect(stats.shallow).toBe(30);
    expect(stats.errand).toBe(20);
    expect(stats.ritual).toBe(25);
    expect(stats.total).toBe(165);
    expect(stats.openCount).toBe(3);
    expect(stats.overBy).toBe(0);
  });

  it("finds nearest upcoming subscription renewal within 31 days", () => {
    const renewal = findNextSubscriptionRenewal(
      [
        { id: "s1", name: "Spotify", amount: 12, currency: "USD", status: "CANCELLED", nextRenewalDate: "2026-12-08", billingDay: 8 },
        { id: "s2", name: "Claude Pro", amount: 20, currency: "USD", status: "ACTIVE", nextRenewalDate: "2026-12-10", billingDay: 10 },
        { id: "s3", name: "Cloudflare", amount: 25, currency: "USD", status: "ACTIVE", nextRenewalDate: null, billingDay: 2 },
      ],
      "2026-12-07",
    );
    expect(renewal).toEqual({
      id: "s2",
      name: "Claude Pro",
      amount: 20,
      currency: "USD",
      daysUntil: 3,
      dateLabel: "Dec 10",
    });
  });

  it("formats short currency cleanly", () => {
    expect(formatCurrencyShort(1420, "USD")).toBe("$1,420");
    expect(formatCurrencyShort(14.5, "USD")).toBe("$14.50");
  });

  it("sanitizes markdown image scraps into thumbnail url and clean text", () => {
    expect(parseScrapPreview("![image](/api/scratch/assets/abc-123)")).toEqual({
      text: "Image note",
      imageUrl: "/api/scratch/assets/abc-123",
    });
    expect(parseScrapPreview("- Check diagram ![fig](https://example.com/a.png) tomorrow")).toEqual({
      text: "Check diagram tomorrow",
      imageUrl: "https://example.com/a.png",
    });
    expect(parseScrapPreview("Plain note about drizzle")).toEqual({
      text: "Plain note about drizzle",
      imageUrl: null,
    });
  });
});
