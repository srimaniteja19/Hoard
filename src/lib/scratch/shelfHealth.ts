import type { ScrapRow } from "@/db/schema";

export type ShelfHealthBucket = "all" | "fresh" | "aging" | "stale";

export interface ShelfHealthSummary {
  freshCount: number;
  agingCount: number;
  staleCount: number;
  totalOpen: number;
  freshPct: number;
  agingPct: number;
  stalePct: number;
  staleIds: string[];
}

const MS_PER_DAY = 86_400_000;
const AGING_MIN_DAYS = 14;
const STALE_MIN_DAYS = 30;

export function scrapAgeDays(createdAt: Date | string, now = new Date()): number {
  const created = createdAt instanceof Date ? createdAt : new Date(createdAt);
  const diff = now.getTime() - created.getTime();
  return Math.max(0, Math.floor(diff / MS_PER_DAY));
}

export function isOpenShelfCandidate(scrap: ScrapRow): boolean {
  if (scrap.isBuried) return false;
  if (scrap.kind === "LOG") return false;
  if (scrap.entities?.isPinned) return false;
  if (scrap.status === "done" || Boolean(scrap.promotedTo)) return false;
  return true;
}

export function getHealthBucketForScrap(
  scrap: ScrapRow,
  now = new Date(),
): Exclude<ShelfHealthBucket, "all"> {
  if (!isOpenShelfCandidate(scrap)) return "fresh";
  const days = scrapAgeDays(scrap.createdAt, now);
  if (days >= STALE_MIN_DAYS) return "stale";
  if (days >= AGING_MIN_DAYS) return "aging";
  return "fresh";
}

export function computeShelfHealth(
  scraps: ScrapRow[],
  now = new Date(),
): ShelfHealthSummary {
  let freshCount = 0;
  let agingCount = 0;
  let staleCount = 0;
  const staleIds: string[] = [];

  for (const scrap of scraps) {
    if (!isOpenShelfCandidate(scrap)) continue;
    const days = scrapAgeDays(scrap.createdAt, now);
    if (days >= STALE_MIN_DAYS) {
      staleCount += 1;
      staleIds.push(scrap.id);
    } else if (days >= AGING_MIN_DAYS) {
      agingCount += 1;
    } else {
      freshCount += 1;
    }
  }

  const totalOpen = freshCount + agingCount + staleCount;
  const denom = Math.max(1, totalOpen);

  return {
    freshCount,
    agingCount,
    staleCount,
    totalOpen,
    freshPct: Math.round((freshCount / denom) * 1000) / 10,
    agingPct: Math.round((agingCount / denom) * 1000) / 10,
    stalePct: Math.round((staleCount / denom) * 1000) / 10,
    staleIds,
  };
}

export function matchesHealthBucket(
  scrap: ScrapRow,
  bucket: ShelfHealthBucket,
  now = new Date(),
): boolean {
  if (bucket === "all") return true;
  if (!isOpenShelfCandidate(scrap)) return false;
  return getHealthBucketForScrap(scrap, now) === bucket;
}

export function formatRelativeScrapAge(createdAt: Date | string, now = new Date()): string {
  const days = scrapAgeDays(createdAt, now);
  if (days === 0) return "TODAY";
  if (days === 1) return "1D AGO";
  return `${days}D AGO`;
}
