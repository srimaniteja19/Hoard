import { describe, expect, it } from "vitest";
import {
  computeCurrentWeek,
  computeDaysIntoPlan,
  computePersonalBests,
  computePlankSeries,
  computeStrongStats,
  generateBonusCircuit,
  parseStrongBackup,
  STRONG_BADGES,
} from "./analytics";
import type { StrongLogEntry } from "./types";

describe("strong analytics & backup compatibility", () => {
  const sampleLogs: StrongLogEntry[] = [
    {
      id: "1",
      date: "2026-11-02",
      type: "A",
      ex: {
        gs: { s: 2, r: 12, kg: 5 },
        fp: { s: 2, r: 10, kg: 5 },
        plank: { s: 2, r: 32 },
      },
      plank: 32,
      steps: 8200,
      feel: "moderate",
      note: "Smooth opener",
      h: { p: 1, s: 1, w: 1, st: 1 },
      bx: ["br", "lat"],
    },
    {
      id: "2",
      date: "2026-11-03",
      type: "B",
      ex: {
        lunge: { s: 2, r: 8 },
        curl: { s: 2, r: 12, kg: 5 },
      },
      plank: 0,
      steps: 10500,
      feel: "moderate",
      note: "",
      h: { p: 1, s: 1 },
      bx: ["sumo", "cat", "cp", "wgs"],
    },
  ];

  it("computes days into plan and current week clamped 1..8", () => {
    expect(computeDaysIntoPlan("2026-11-02", "2026-11-02")).toBe(1);
    expect(computeDaysIntoPlan("2026-11-02", "2026-11-16")).toBe(15);
    expect(computeCurrentWeek("2026-11-02", "2026-11-02")).toBe(1);
    expect(computeCurrentWeek("2026-11-02", "2026-11-16")).toBe(3);
    expect(computeCurrentWeek("2026-11-02", "2027-04-01")).toBe(8);
  });

  it("computes volume, reps, plank PR, and unlocked badges", () => {
    const stats = computeStrongStats({
      start: "2026-11-02",
      logs: sampleLogs,
    });
    expect(stats.strengthLogs).toHaveLength(2);
    expect(stats.weeklyStrengthCounts[0]).toBe(2);
    expect(stats.bestPlankSec).toBe(32);
    expect(stats.bestSteps).toBe(10500);
    // gs: 24, fp: 20, lunge: 16, curl: 24 => 84 reps
    expect(stats.totalRepsLogged).toBe(84);
    // (24 * 5) + (20 * 5) + (24 * 5) = 340 kg
    expect(stats.totalVolumeKg).toBe(340);
    expect(stats.uniqueBonusIds.size).toBe(6);

    const unlocked = STRONG_BADGES.filter((b) => b.check(stats)).map((b) => b.id);
    expect(unlocked).toContain("first-rep");
    expect(unlocked).toContain("rock-solid");
    expect(unlocked).toContain("explorer");
    expect(unlocked).toContain("10k-day");
  });

  it("computes personal bests and plank series", () => {
    const pbs = computePersonalBests(sampleLogs);
    const gs = pbs.find((p) => p.exerciseId === "gs");
    expect(gs?.bestRepsOrSec).toBe(12);
    expect(gs?.heaviestKg).toBe(5);
    expect(gs?.bestVolumeKg).toBe(120);

    const plankSeries = computePlankSeries(sampleLogs);
    expect(plankSeries).toEqual([{ date: "2026-11-02", seconds: 32 }]);
  });

  it("generates low-impact bonus circuits excluding Spicy level 3 moves", () => {
    const circuit = generateBonusCircuit({
      minutes: 10,
      focus: "Mix",
      lowImpact: true,
      savedIds: [],
    });
    expect(circuit).toHaveLength(10);
    expect(circuit.every((m) => m.level < 3)).toBe(true);
    expect(circuit[9].category).toBe("Mobility");
  });

  it("parses legacy eightWeeksStrong.v1 JSON backups cleanly", () => {
    const legacyJson = JSON.stringify({
      start: "2026-11-02",
      saved: ["br", "invalid_id"],
      logs: [
        {
          id: "99",
          date: "2026-11-02",
          type: "A",
          ex: { gs: { s: 2, r: 15, kg: 5 } },
          plank: 40,
          steps: 9000,
          feel: "easy",
          note: "Legacy import",
          h: { p: 1 },
          bx: ["br", "unknown"],
        },
      ],
    });
    const parsed = parseStrongBackup(legacyJson, "2026-11-30");
    expect(parsed).not.toBeNull();
    expect(parsed?.start).toBe("2026-11-02");
    expect(parsed?.saved).toEqual(["br"]);
    expect(parsed?.logs).toHaveLength(1);
    expect(parsed?.logs[0].bx).toEqual(["br"]);
  });
});
