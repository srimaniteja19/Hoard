import { describe, expect, it } from "vitest";
import type { ScrapRow } from "@/db/schema";
import {
  computeShelfHealth,
  formatRelativeScrapAge,
  matchesHealthBucket,
} from "./shelfHealth";

function makeScrap(overrides: Partial<ScrapRow> = {}): ScrapRow {
  const now = new Date("2026-12-07T12:00:00Z");
  return {
    id: "s-1",
    userId: "u-1",
    content: "Test scrap",
    kind: "FRAGMENT",
    color: "cyan",
    tilt: "0deg",
    notes: "",
    status: "raw",
    statusLabel: "RAW",
    promotedTo: null,
    promotedId: null,
    threadN: 0,
    threadSummary: null,
    weldedToId: null,
    loggedFor: "2026-12-07",
    occurredOn: null,
    entities: {},
    tags: [],
    isBuried: false,
    buriedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * 86_400_000);
}

describe("shelfHealth", () => {
  const now = new Date("2026-12-07T12:00:00Z");

  it("buckets open shelf scraps and excludes pinned, LOG, buried, and promoted scraps", () => {
    const scraps: ScrapRow[] = [
      makeScrap({ id: "fresh-1", createdAt: daysBefore(now, 2) }),
      makeScrap({ id: "aging-1", createdAt: daysBefore(now, 18) }),
      makeScrap({ id: "stale-1", createdAt: daysBefore(now, 35) }),
      makeScrap({ id: "stale-2", createdAt: daysBefore(now, 45) }),
      makeScrap({ id: "pinned-old", createdAt: daysBefore(now, 50), entities: { isPinned: true } }),
      makeScrap({ id: "log-old", kind: "LOG", createdAt: daysBefore(now, 50) }),
      makeScrap({ id: "promoted-old", createdAt: daysBefore(now, 50), promotedTo: "til", status: "done" }),
      makeScrap({ id: "buried-old", createdAt: daysBefore(now, 50), isBuried: true }),
    ];

    const summary = computeShelfHealth(scraps, now);
    expect(summary.freshCount).toBe(1);
    expect(summary.agingCount).toBe(1);
    expect(summary.staleCount).toBe(2);
    expect(summary.totalOpen).toBe(4);
    expect(summary.staleIds).toEqual(["stale-1", "stale-2"]);
    expect(summary.freshPct).toBe(25);
    expect(summary.agingPct).toBe(25);
    expect(summary.stalePct).toBe(50);
  });

  it("filters scraps accurately by health bucket", () => {
    const fresh = makeScrap({ id: "f", createdAt: daysBefore(now, 5) });
    const stale = makeScrap({ id: "s", createdAt: daysBefore(now, 35) });
    const pinned = makeScrap({ id: "p", createdAt: daysBefore(now, 35), entities: { isPinned: true } });

    expect(matchesHealthBucket(fresh, "fresh", now)).toBe(true);
    expect(matchesHealthBucket(fresh, "stale", now)).toBe(false);
    expect(matchesHealthBucket(stale, "stale", now)).toBe(true);
    expect(matchesHealthBucket(pinned, "stale", now)).toBe(false);
    expect(matchesHealthBucket(pinned, "all", now)).toBe(true);
  });

  it("formats relative scrap age concisely", () => {
    expect(formatRelativeScrapAge(now, now)).toBe("TODAY");
    expect(formatRelativeScrapAge(daysBefore(now, 1), now)).toBe("1D AGO");
    expect(formatRelativeScrapAge(daysBefore(now, 19), now)).toBe("19D AGO");
  });
});
