export type StrongSessionType = "A" | "B" | "W" | "X" | "R";

export type StrongFeel = "easy" | "moderate" | "hard";

export type StrongBonusCategory =
  | "Lower"
  | "Upper"
  | "Core"
  | "Cardio"
  | "Mobility";

export type StrongDifficultyLevel = 1 | 2 | 3;

export interface StrongExerciseLogValue {
  /** Sets completed */
  s?: number;
  /** Reps per set (or seconds for plank/timed holds) */
  r?: number;
  /** Load in kg */
  kg?: number;
}

export type StrongHabitsMap = {
  p?: 1 | boolean;
  s?: 1 | boolean;
  w?: 1 | boolean;
  st?: 1 | boolean;
};

export interface StrongLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: StrongSessionType;
  ex: Record<string, StrongExerciseLogValue>;
  plank: number;
  steps: number;
  feel: StrongFeel;
  note: string;
  h: StrongHabitsMap;
  bx: string[];
  durationSec?: number;
  updatedAt?: number;
}

export interface StrongCustomRoutine {
  id: string;
  name: string;
  minutes: number;
  focus: string;
  lowImpact: boolean;
  moveIds: string[];
  workSec: number;
  restSec: number;
  createdAt: number;
}

export interface StrongProfileSettings {
  weightKg: number;
  heightCm: number;
  dumbbellKg: number;
  kettlebellKg: string;
  defaultRestSec: number;
}

export interface StrongStore {
  /** Plan start Monday or chosen date (YYYY-MM-DD) */
  start: string;
  /** Logged workouts & daily check-ins */
  logs: StrongLogEntry[];
  /** Saved bonus move shortlist IDs */
  saved: string[];
  /** Saved custom bonus circuits */
  routines: StrongCustomRoutine[];
  /** User body & equipment profile */
  profile: StrongProfileSettings;
  /** Epoch ms of last mutation */
  at: number;
}

export interface StrongMainExercise {
  id: string;
  slug: string;
  name: string;
  workout: "A" | "B";
  order: number;
  rx: string;
  sets: number;
  repHint: string;
  defaultKg?: number;
  isTimed?: boolean;
  focus: string[];
  cues: string;
  benefit: string;
  easier: string;
  easierImg?: string;
  photoNote?: string;
  photoPrefix: string;
  singleFrame?: boolean;
  isSvg?: boolean;
  optional?: boolean;
  youtubeQuery: string;
}

export interface StrongBonusExercise {
  id: string;
  slug: string;
  name: string;
  category: StrongBonusCategory;
  level: StrongDifficultyLevel;
  equipment: string;
  rx: string;
  howTo: string;
  benefit: string;
  photoPrefix: string;
  youtubeQuery: string;
}

export interface StrongSupportMove {
  id: string;
  slug: string;
  name: string;
  phase: "warmup" | "cooldown";
  rx: string;
  cues: string;
  benefit: string;
  photoPrefix: string;
  youtubeQuery: string;
}

export type UnifiedExerciseItem =
  | ({ kind: "main" } & StrongMainExercise)
  | ({ kind: "bonus" } & StrongBonusExercise)
  | ({ kind: "support" } & StrongSupportMove);
