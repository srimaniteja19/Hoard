import type {
  StrongBonusCategory,
  StrongBonusExercise,
  StrongDifficultyLevel,
  StrongMainExercise,
  StrongSessionType,
  StrongSupportMove,
  UnifiedExerciseItem,
} from "./types";

export function youtubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const MAIN_EXERCISES: Record<string, StrongMainExercise> = {
  gs: {
    id: "gs",
    slug: "goblet-squat",
    name: "Goblet squat",
    workout: "A",
    order: 1,
    rx: "2 × 10–15",
    sets: 2,
    repHint: "10–15",
    defaultKg: 5,
    focus: ["Quads", "Glutes", "Trunk"],
    cues: "Hold one 5 kg dumbbell vertically at your chest, feet about shoulder-width. Sit down between your hips, heels down, knees tracking in line with your toes. Use a comfortable depth.",
    benefit:
      "Builds the leg and hip strength you use for stairs, getting up from chairs and lifting. Holding the weight in front keeps your torso upright and your core switched on.",
    easier: "Bodyweight squats to a chair.",
    easierImg: "bws1",
    photoNote:
      "Demo uses a kettlebell held by the horns and squats deeper than you need to. Your dumbbell or kettlebell both work.",
    photoPrefix: "gs",
    youtubeQuery: "dumbbell goblet squat beginner form",
  },
  fp: {
    id: "fp",
    slug: "dumbbell-floor-press",
    name: "Dumbbell floor press",
    workout: "A",
    order: 2,
    rx: "2 × 10–12",
    sets: 2,
    repHint: "10–12",
    defaultKg: 5,
    focus: ["Chest", "Triceps", "Front shoulders"],
    cues: "Lie on your back, knees bent, dumbbells above your chest. Lower until your upper arms gently touch the floor, then press up without banging the weights together.",
    benefit:
      "Pressing strength for chest and arms, no bench needed. The floor stops your elbows at a safe depth, which makes it shoulder-friendly for beginners.",
    easier: "One dumbbell held securely in both hands, or wall push-ups.",
    easierImg: "incl1",
    photoPrefix: "fp",
    youtubeQuery: "dumbbell floor press form",
  },
  row: {
    id: "row",
    slug: "bent-over-dumbbell-row",
    name: "Bent-over dumbbell row",
    workout: "A",
    order: 3,
    rx: "2 × 10–15",
    sets: 2,
    repHint: "10–15",
    defaultKg: 5,
    focus: ["Upper back", "Lats", "Biceps"],
    cues: "Soften your knees, hinge at the hips, keep your spine neutral. Pull your elbows toward your hips, pause, lower slowly. No shrugging or twisting.",
    benefit:
      "Balances all the pushing you do and strengthens the upper back that holds good posture, which helps after long days at a desk.",
    easier: "Support one hand on a sturdy chair and row one arm at a time.",
    photoPrefix: "row",
    youtubeQuery: "bent over dumbbell row form",
  },
  rdl: {
    id: "rdl",
    slug: "romanian-deadlift",
    name: "Romanian deadlift",
    workout: "A",
    order: 4,
    rx: "2 × 10–15",
    sets: 2,
    repHint: "10–15",
    defaultKg: 5,
    focus: ["Hamstrings", "Glutes"],
    cues: "Dumbbells in front of your thighs, small knee bend, push your hips back. Lower only until you feel a hamstring stretch with a neutral back; stand by driving your hips forward.",
    benefit:
      "Teaches the hip hinge, the safest way to pick things up, while strengthening hamstrings, glutes and lower-back stability with relatively low joint stress.",
    easier: "Practice the hip hinge without weights.",
    photoNote:
      "The model lowers further than a beginner needs. Stop where your back would start to round.",
    photoPrefix: "rdl",
    youtubeQuery: "dumbbell romanian deadlift form",
  },
  plank: {
    id: "plank",
    slug: "forearm-plank",
    name: "Forearm plank",
    workout: "A",
    order: 5,
    rx: "2 × 15–30 s",
    sets: 2,
    repHint: "15–30 s",
    isTimed: true,
    focus: ["Abs", "Trunk stability"],
    cues: "Elbows under shoulders; head, hips and heels in one line. Gently brace, breathe normally. Stop before your lower back sags.",
    benefit:
      "Trains your core to resist your lower back arching, the same stiffness that protects your spine during squats and deadlifts.",
    easier: "Plank with knees on the floor.",
    photoNote:
      "The first frame shows the set-up from your knees; the second is the full plank.",
    photoPrefix: "plank",
    youtubeQuery: "forearm plank beginner form",
  },
  lunge: {
    id: "lunge",
    slug: "reverse-lunge",
    name: "Reverse lunge",
    workout: "B",
    order: 1,
    rx: "2 × 6–10 / leg",
    sets: 2,
    repHint: "6–10 / leg",
    focus: ["Quads", "Glutes", "Balance"],
    cues: "Step one foot back and lower only as far as is comfortable. Front foot planted, torso tall. Push through the front foot to return. Use a wall for balance if needed.",
    benefit:
      "Works each leg on its own, so it evens out left-right differences and builds balance. Stepping back is usually easier to control than stepping forward.",
    easier: "Hold a chair, or do a short step-back without lowering deeply.",
    photoNote:
      "The demo holds dumbbells. Start with bodyweight, as your plan says.",
    photoPrefix: "lunge",
    youtubeQuery: "reverse lunge beginner form",
  },
  sp: {
    id: "sp",
    slug: "shoulder-press",
    name: "Shoulder press",
    workout: "B",
    order: 2,
    rx: "2 × 8–10",
    sets: 2,
    repHint: "8–10",
    defaultKg: 5,
    focus: ["Shoulders", "Triceps"],
    cues: "Try one 5 kg dumbbell at a time, only if you can press smoothly without leaning back or shrugging. Too heavy? Use a lighter object or controlled wall push-ups. Never force the overhead range.",
    benefit:
      "Overhead strength for reaching and lifting things onto shelves. Pressing one arm at a time also makes your core work to stop you leaning.",
    easier: "Wall push-ups or very light, pain-free arm raises.",
    easierImg: "incl1",
    photoPrefix: "sp",
    youtubeQuery: "single arm dumbbell shoulder press form",
  },
  curl: {
    id: "curl",
    slug: "biceps-curl",
    name: "Biceps curl",
    workout: "B",
    order: 3,
    rx: "2 × 10–15",
    sets: 2,
    repHint: "10–15",
    defaultKg: 5,
    focus: ["Biceps", "Forearms"],
    cues: "Elbows near your sides, palms forward or facing in. Curl without swinging; take 2–3 seconds to lower. If 5 kg is too heavy, curl one arm at a time or use a lighter household object.",
    benefit:
      "Arm and grip strength for carrying bags, kids and groceries. The slow lowering builds control and muscle.",
    easier: "One arm at a time, or a shorter range with full control.",
    photoPrefix: "curl",
    youtubeQuery: "dumbbell biceps curl form",
  },
  kbdl: {
    id: "kbdl",
    slug: "kettlebell-deadlift",
    name: "Kettlebell deadlift",
    workout: "B",
    order: 4,
    rx: "2 × 12–15",
    sets: 2,
    repHint: "12–15",
    defaultKg: 5,
    focus: ["Glutes", "Hamstrings", "Back of legs"],
    cues: "Kettlebell between your feet. Hinge at the hips, bend your knees enough to reach it, grip firmly and stand by pushing the floor away. Keep it close; set it down with control.",
    benefit:
      "Practice for the most useful real-world lift: picking something up off the floor with a strong, neutral back.",
    easier: "Practice unloaded hip hinges first.",
    photoNote:
      "Photo shows the bottom position. Stand all the way up to finish each rep.",
    photoPrefix: "kbdl",
    singleFrame: true,
    youtubeQuery: "kettlebell deadlift beginner form",
  },
  bug: {
    id: "bug",
    slug: "dead-bug",
    name: "Dead bug",
    workout: "B",
    order: 5,
    rx: "2 × 6–10 / side",
    sets: 2,
    repHint: "6–10 / side",
    focus: ["Deep core", "Coordination"],
    cues: "On your back, arms up, hips and knees bent. Slowly lower the opposite arm and leg only as far as your lower back stays gently steady. Alternate sides.",
    benefit:
      "Works all the abdominal muscles, including the deep transversus abdominis, while lying down in a back-friendly position. It also trains coordination.",
    easier: "Move one heel at a time and keep your arms still.",
    photoNote:
      "The demo straightens the legs, which is the harder version. Keep your knees bent to start.",
    photoPrefix: "bug",
    youtubeQuery: "dead bug exercise form",
  },
  march: {
    id: "march",
    slug: "marching-finisher",
    name: "Marching finisher",
    workout: "B",
    order: 6,
    rx: "2 × 30–45 s",
    sets: 2,
    repHint: "30–45 s",
    isTimed: true,
    optional: true,
    isSvg: true,
    focus: ["Light cardio"],
    cues: "March briskly in place, arms swinging naturally. Keep it moderate: you should be able to speak in short sentences.",
    benefit:
      "Gets your heart rate up with zero impact, adding easy cardio minutes toward your weekly total.",
    easier: "March slowly, or skip it if time is short.",
    photoPrefix: "march",
    youtubeQuery: "marching in place cardio",
  },
};

export const WORKOUT_EXERCISES: Record<"A" | "B", string[]> = {
  A: ["gs", "fp", "row", "rdl", "plank"],
  B: ["lunge", "sp", "curl", "kbdl", "bug", "march"],
};

const RAW_BONUS: Array<
  [
    string,
    string,
    StrongBonusCategory,
    StrongDifficultyLevel,
    string,
    string,
    string,
    string,
    string,
  ]
> = [
  [
    "br",
    "Glute bridge",
    "Lower",
    1,
    "Bodyweight",
    "2 × 12–15",
    "Lie on your back, knees bent, feet flat. Squeeze your glutes and lift your hips until knees, hips and shoulders line up, then lower slowly.",
    "Wakes up glutes that long sitting switches off, and supports your hips and lower back.",
    "glute bridge form",
  ],
  [
    "slb",
    "Single-leg glute bridge",
    "Lower",
    2,
    "Bodyweight",
    "2 × 6–10 / side",
    "Same as a bridge, with one foot planted and the other leg straight. Keep your hips level as you lift.",
    "Builds each side on its own, evening out left-right differences.",
    "single leg glute bridge form",
  ],
  [
    "sumo",
    "Sumo squat",
    "Lower",
    1,
    "1 dumbbell",
    "2 × 10–15",
    "Wide stance, toes turned out, one dumbbell hanging between your legs. Sit straight down, pushing your knees out over your toes.",
    "Hits inner thighs and glutes more than a regular squat, and is easy to balance.",
    "dumbbell sumo squat form",
  ],
  [
    "ss",
    "Split squat",
    "Lower",
    2,
    "Bodyweight or dumbbells",
    "2 × 8–10 / leg",
    "Long staggered stance. Drop your back knee straight down toward the floor, then push up through the front foot. Both feet stay planted.",
    "Single-leg strength with less balance demand than a lunge. Great once 5 kg squats feel light.",
    "split squat beginner form",
  ],
  [
    "step",
    "Step-up",
    "Lower",
    2,
    "Sturdy step or stair",
    "2 × 8 / leg",
    "Put your whole foot on a stable step, drive through that heel to stand tall, lift the other knee, then step down with control.",
    "Real-life leg strength for stairs and hills that also raises your heart rate.",
    "step up exercise form",
  ],
  [
    "calfr",
    "Calf raise",
    "Lower",
    1,
    "Dumbbells optional",
    "2 × 15–20",
    "Stand tall (hold a wall for balance), rise onto the balls of your feet, pause, lower slowly.",
    "Stronger calves and ankles for walking, running and balance.",
    "standing calf raise form",
  ],
  [
    "sldl",
    "Single-leg kettlebell deadlift",
    "Lower",
    3,
    "Kettlebell",
    "2 × 6–8 / leg",
    "Hold the kettlebell in the hand opposite your standing leg. Hinge forward as the free leg reaches back, hips square, then stand tall. Touch a wall if needed.",
    "Balance, hamstrings and glutes in one move, and it makes a light kettlebell feel much heavier.",
    "single leg kettlebell deadlift form",
  ],
  [
    "slr",
    "Standing side leg raise",
    "Lower",
    1,
    "Chair for balance",
    "2 × 12 / side",
    "Hold a chair, keep your torso tall and lift one straight leg out to the side, toes forward, then lower slowly.",
    "Strengthens the outer hip, which helps keep your knees tracking well in squats and lunges.",
    "standing side leg raise form",
  ],
  [
    "gk",
    "Glute kickback",
    "Lower",
    1,
    "Bodyweight",
    "2 × 12 / side",
    "On hands and knees with a flat back, push one heel up toward the ceiling without arching your lower back.",
    "Glute focus with no load on the spine. A good finisher.",
    "quadruped glute kickback form",
  ],
  [
    "pu",
    "Push-up",
    "Upper",
    3,
    "Bodyweight",
    "2 × 5–10",
    "Hands just wider than shoulders, body in one straight line. Lower your chest toward the floor and press back up. Use your knees or a counter to make it easier.",
    "The classic upper-body builder, working chest, shoulders, triceps and core together.",
    "push up beginner form",
  ],
  [
    "lat",
    "Lateral raise",
    "Upper",
    2,
    "Dumbbells",
    "2 × 10–12",
    "Slight bend in the elbows. Raise the dumbbells out to the sides to shoulder height, then lower slowly. No swinging; do one arm at a time if 5 kg is heavy.",
    "Builds the side of the shoulder for broader, more stable shoulders.",
    "dumbbell lateral raise form",
  ],
  [
    "rf",
    "Reverse fly",
    "Upper",
    2,
    "Dumbbells",
    "2 × 10–12",
    "Hinge forward with a flat back, or rest your chest on an incline. Open your arms wide, squeezing your shoulder blades, then lower slowly.",
    "Strengthens the rear shoulders and upper back, which helps posture after desk work.",
    "bent over dumbbell reverse fly form",
  ],
  [
    "hc",
    "Hammer curl",
    "Upper",
    1,
    "Dumbbells",
    "2 × 10–12",
    "Palms face each other throughout. Curl without swinging and lower over 2–3 seconds.",
    "Works the biceps and the forearm muscles behind a strong grip.",
    "dumbbell hammer curl form",
  ],
  [
    "ote",
    "Overhead triceps extension",
    "Upper",
    2,
    "1 dumbbell",
    "2 × 10–12",
    "Hold one dumbbell overhead with both hands. Keep your elbows pointing forward, lower it behind your head, then straighten your arms.",
    "Targets the long head of the triceps, which makes up much of the back of your arm.",
    "overhead dumbbell triceps extension form",
  ],
  [
    "tk",
    "Triceps kickback",
    "Upper",
    1,
    "Dumbbell",
    "2 × 10–12 / arm",
    "Support one hand on a chair, upper arm tight to your side. Straighten the elbow to push the weight back, then return slowly.",
    "Isolates the triceps with very light weight, which is perfect for 5 kg.",
    "dumbbell triceps kickback form",
  ],
  [
    "kbr",
    "One-arm kettlebell row",
    "Upper",
    1,
    "Kettlebell",
    "2 × 10–12 / arm",
    "Staggered stance, one hand on a chair, flat back. Pull the kettlebell toward your hip, pause, lower.",
    "Extra back and lat work to balance out all the pushing.",
    "one arm kettlebell row form",
  ],
  [
    "shr",
    "Dumbbell shrug",
    "Upper",
    1,
    "Dumbbells",
    "2 × 12–15",
    "Stand tall, dumbbells at your sides. Lift your shoulders straight up toward your ears, hold a second, lower. Don't roll them.",
    "Strengthens the upper traps for carrying and shoulder support.",
    "dumbbell shrug form",
  ],
  [
    "spl",
    "Side plank",
    "Core",
    2,
    "Bodyweight",
    "2 × 15–30 s / side",
    "Elbow under shoulder, feet stacked, or knees down to start. Lift your hips into one straight line and hold.",
    "Trains the sides of your core that stop you bending sideways, which matters for back health.",
    "side plank beginner form",
  ],
  [
    "sup",
    "Superman",
    "Core",
    1,
    "Bodyweight",
    "2 × 8–10",
    "Lie face down, arms overhead. Gently lift arms, chest and legs a few centimetres, hold 2 seconds, lower.",
    "Strengthens the lower back and glutes that balance out your abs.",
    "superman exercise form",
  ],
  [
    "rt",
    "Russian twist",
    "Core",
    2,
    "Bodyweight or light weight",
    "2 × 8–10 / side",
    "Sit with knees bent, heels down. Lean back slightly with a long spine and rotate your chest side to side. Keep your feet on the floor as a beginner.",
    "Builds rotational core control for sport and everyday twisting.",
    "russian twist beginner form",
  ],
  [
    "cr",
    "Crunch",
    "Core",
    1,
    "Bodyweight",
    "2 × 12–15",
    "On your back, knees bent. Curl your shoulders off the floor by tightening your abs, hands lightly by your head. Never pull on your neck.",
    "Simple, direct ab work to round out planks and dead bugs.",
    "crunch proper form",
  ],
  [
    "ht",
    "Heel taps",
    "Core",
    1,
    "Bodyweight",
    "2 × 10 / side",
    "On your back, knees bent, shoulders slightly lifted. Reach side to side to tap each heel.",
    "Works the obliques with a low-stress movement.",
    "alternating heel touches exercise",
  ],
  [
    "sj",
    "Star jump",
    "Cardio",
    3,
    "Bodyweight",
    "2 × 20–30 s",
    "From a small squat, jump up spreading arms and legs into a star and land softly with bent knees. Swap for step-out jacks if your joints say no.",
    "A quick heart-rate spike that also trains power and coordination.",
    "star jump exercise form",
  ],
  [
    "mc",
    "Mountain climbers",
    "Cardio",
    3,
    "Bodyweight",
    "2 × 20–30 s",
    "From a high plank, drive one knee toward your chest, then switch, keeping your hips low. Start slow and controlled.",
    "Cardio and core together, with no equipment.",
    "mountain climbers beginner form",
  ],
  [
    "fw",
    "Farmer's carry",
    "Cardio",
    1,
    "Dumbbells or kettlebell",
    "3 × 30–40 s walk",
    "Hold a weight in each hand (or one, for a suitcase carry), stand tall and walk slowly around the room without leaning.",
    "Grip, posture and full-body strength, just like carrying the shopping.",
    "farmers carry dumbbell form",
  ],
  [
    "iw",
    "Inchworm",
    "Cardio",
    2,
    "Bodyweight",
    "2 × 5",
    "Stand, hinge down to touch the floor, walk your hands out to a plank, then walk them back and stand up.",
    "Warms up the whole body and stretches the hamstrings while working shoulders and core.",
    "inchworm exercise form",
  ],
  [
    "cat",
    "Cat-cow",
    "Mobility",
    1,
    "Mat",
    "6–8 slow reps",
    "On hands and knees, round your back up toward the ceiling, then let your belly drop and lift your chest. Move with your breath.",
    "Gently mobilises the whole spine. Great on walk days.",
    "cat cow stretch",
  ],
  [
    "cp",
    "Child's pose",
    "Mobility",
    1,
    "Mat",
    "30–60 s",
    "Kneel, sit your hips toward your heels and reach your arms forward along the floor. Breathe slowly.",
    "A relaxing stretch for the back, hips and shoulders after training.",
    "childs pose stretch",
  ],
  [
    "wgs",
    "World's greatest stretch",
    "Mobility",
    2,
    "Bodyweight",
    "3 / side",
    "Step into a long lunge, both hands inside your front foot, then rotate one arm up to the ceiling. Return and switch sides.",
    "Opens hips, hamstrings and upper back in one flowing move.",
    "worlds greatest stretch",
  ],
  [
    "hf",
    "Kneeling hip flexor stretch",
    "Mobility",
    1,
    "Mat",
    "30 s / side",
    "Kneel on one knee, other foot forward. Squeeze the glute of the kneeling leg and shift your hips gently forward until you feel a stretch at the front of the hip.",
    "Loosens hips tightened by sitting, which can make squats and lunges feel smoother.",
    "kneeling hip flexor stretch",
  ],
];

export const BONUS_EXERCISES: StrongBonusExercise[] = RAW_BONUS.map(
  ([id, name, category, level, equipment, rx, howTo, benefit, youtubeQuery]) => ({
    id,
    slug: toSlug(name),
    name,
    category,
    level,
    equipment,
    rx,
    howTo,
    benefit,
    photoPrefix: `x_${id}`,
    youtubeQuery,
  })
);

export const BONUS_BY_ID: Record<string, StrongBonusExercise> = Object.fromEntries(
  BONUS_EXERCISES.map((item) => [item.id, item])
);

export const SUPPORT_MOVES: StrongSupportMove[] = [
  {
    id: "bws",
    slug: "bodyweight-squat-warmup",
    name: "Bodyweight squat",
    phase: "warmup",
    rx: "8–10 slow reps",
    cues: "Stand shoulder-width apart, lower comfortably with heels planted and chest tall, then stand smoothly without rushing.",
    benefit: "Lubricates hips, knees and ankles before loaded squats or lunges.",
    photoPrefix: "bws",
    youtubeQuery: "bodyweight squat warmup form",
  },
  {
    id: "arms",
    slug: "arm-circles-warmup",
    name: "Arm circles",
    phase: "warmup",
    rx: "10 each direction",
    cues: "Extend arms comfortably out to the sides and trace smooth circles forward for 10 reps, then backward for 10 reps.",
    benefit: "Warms the shoulder capsule and upper back ahead of pressing and rows.",
    photoPrefix: "arms",
    youtubeQuery: "standing arm circles warmup",
  },
  {
    id: "calf",
    slug: "calf-stretch",
    name: "Calf stretch",
    phase: "cooldown",
    rx: "15–20 s each side",
    cues: "Step one foot back, press the rear heel gently toward the floor with a straight back knee, keeping the stretch mild.",
    benefit: "Eases lower-leg tension after squats, lunges and brisk walking.",
    photoPrefix: "calf",
    youtubeQuery: "standing calf stretch beginner",
  },
  {
    id: "quad",
    slug: "front-thigh-stretch",
    name: "Front-thigh stretch",
    phase: "cooldown",
    rx: "15–20 s each side",
    cues: "Hold a wall or chair for balance, draw one heel gently toward your glutes while keeping knees close together and torso tall.",
    benefit: "Relaxes the quadriceps and hip flexors after squats and reverse lunges.",
    photoPrefix: "quad",
    youtubeQuery: "standing quad stretch form",
  },
  {
    id: "chest",
    slug: "chest-stretch",
    name: "Chest stretch",
    phase: "cooldown",
    rx: "15–20 s",
    cues: "Clasp hands gently behind you or rest forearms on a doorframe, opening the chest smoothly without forcing the shoulders.",
    benefit: "Opens the front of the chest and shoulders after floor presses and desk work.",
    photoPrefix: "chest",
    youtubeQuery: "standing chest opener stretch",
  },
  {
    id: "ham",
    slug: "hamstring-stretch",
    name: "Hamstring stretch",
    phase: "cooldown",
    rx: "15–20 s each side",
    cues: "Extend one heel forward with toes up, soften the standing knee and hinge lightly from the hips with a neutral spine.",
    benefit: "Gently lengthens the back of the thighs after deadlifts and hinges.",
    photoPrefix: "ham",
    youtubeQuery: "standing hamstring stretch neutral spine",
  },
];

export const LEVEL_LABELS: Record<StrongDifficultyLevel, string> = {
  1: "Easy",
  2: "Moderate",
  3: "Spicy",
};

export const WARMUP_CHECKLIST: string[] = [
  "March gently in place for 60 seconds",
  "8–10 slow bodyweight squats",
  "8 hip hinges",
  "10 arm circles in each direction",
  "5 easy reverse steps per leg",
];

export const COOLDOWN_CHECKLIST: string[] = [
  "Walk slowly for 60 seconds",
  "Calf stretch, 15–20 s each side",
  "Front-thigh stretch, 15–20 s each side",
  "Chest stretch, 15–20 s",
  "Hamstring stretch, 15–20 s each side",
];

export const WEEKLY_PLAN: StrongSessionType[] = ["A", "B", "W", "A", "B", "X", "R"];

export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const SESSION_TYPES: Record<
  StrongSessionType,
  {
    code: StrongSessionType;
    letter: string;
    name: string;
    shortName: string;
    subtitle: string;
    tokenVar: string;
    durationLabel: string;
  }
> = {
  A: {
    code: "A",
    letter: "A",
    name: "Workout A",
    shortName: "Full-body",
    subtitle: "Full-body strength",
    tokenVar: "var(--strong-a)",
    durationLabel: "25 min",
  },
  B: {
    code: "B",
    letter: "B",
    name: "Workout B",
    shortName: "Conditioning",
    subtitle: "Strength + conditioning",
    tokenVar: "var(--strong-b)",
    durationLabel: "25 min",
  },
  W: {
    code: "W",
    letter: "W",
    name: "Walk",
    shortName: "Walk + mobility",
    subtitle: "Easy/brisk walk + mobility",
    tokenVar: "var(--strong-w)",
    durationLabel: "20–35 min",
  },
  X: {
    code: "X",
    letter: "+",
    name: "Active",
    shortName: "Active choice",
    subtitle: "Walk, easy cycling or anything you enjoy",
    tokenVar: "var(--strong-x)",
    durationLabel: "Flexible",
  },
  R: {
    code: "R",
    letter: "R",
    name: "Rest",
    shortName: "Full rest",
    subtitle: "Full rest & recovery",
    tokenVar: "var(--strong-r)",
    durationLabel: "Off day",
  },
};

export const DAILY_HABITS = [
  { key: "p" as const, label: "Protein 90–115 g", short: "Protein" },
  { key: "s" as const, label: "Slept 7–9 h", short: "Sleep" },
  { key: "w" as const, label: "Drank enough water", short: "Water" },
  { key: "st" as const, label: "7,000+ steps", short: "7k+ steps" },
];

export interface ProgressionPhase {
  weeks: string;
  title: string;
  summary: string;
  prescriptionTip: string;
}

export const PROGRESSION_PHASES: ProgressionPhase[] = [
  {
    weeks: "1–2",
    title: "Learn technique",
    summary: "2 sets per exercise, lower end of the rep range, generous rests.",
    prescriptionTip: "Focus on smooth tempo and stopping with 3 clean reps in reserve.",
  },
  {
    weeks: "3–4",
    title: "Add reps",
    summary:
      "If you recover well, add reps gradually. Add a third set to squats, floor press and rows (A) or lunges (B).",
    prescriptionTip: "Keep total session under 25–28 minutes; never rush rests.",
  },
  {
    weeks: "5–6",
    title: "Top of the range",
    summary:
      "Same sets, working toward the upper end of the rep range. Lower the weights slowly, about 2–3 seconds.",
    prescriptionTip: "Controlled eccentric (2–3 s down) increases time under tension safely.",
  },
  {
    weeks: "7–8",
    title: "Own the form",
    summary:
      "Keep form controlled. If a move is easy at the top of its range for every set, try a harder safe variation.",
    prescriptionTip: "Single-leg variations and pauses make 5 kg dumbbells work much harder.",
  },
];

export interface RoadMilestone {
  dayThreshold: number;
  timeframe: string;
  headline: string;
  body: string;
  strength: string;
  mind: string;
  nextMove: string;
}

export const ADAPTATION_ROAD: RoadMilestone[] = [
  {
    dayThreshold: 14,
    timeframe: "2 weeks",
    headline: "It starts to click",
    body: "Some muscle soreness 24–48 hours after early sessions is normal and fades as your body gets used to the work.",
    strength:
      "Moves feel smoother and steadier. Early strength gains come mostly from your nervous system learning to recruit muscle, not from bigger muscles yet.",
    mind: "Sessions start to feel familiar instead of awkward.",
    nextMove: "Own the technique. Stay at the low end of the rep ranges.",
  },
  {
    dayThreshold: 30,
    timeframe: "1 month",
    headline: "Same weight, more reps",
    body: "Less soreness after sessions. Walks and stairs start to feel easier.",
    strength:
      "Nervous-system gains are still doing most of the work, so expect steady rep increases at the same 5 kg.",
    mind: 'Don\'t judge yourself by the "21 days to a habit" myth. It isn\'t based on science.',
    nextMove:
      "Add reps gradually; add the third set in Workout A if you're recovering well.",
  },
  {
    dayThreshold: 60,
    timeframe: "2 months",
    headline: "Plan complete",
    body: "Studies measure muscle fibre size growing by around week 6, and many beginners see visible changes somewhere between 6 and 12 weeks.",
    strength:
      "Your lower body may now find 5 kg light. That's a sign of progress, not a problem.",
    mind: "A 2024 review found the median time to form a health habit was about 59–66 days, which is right where you are.",
    nextMove:
      "Run the 8 weeks again with harder variations (single-leg, slower lowering), or consider heavier or adjustable weights.",
  },
  {
    dayThreshold: 90,
    timeframe: "3 months",
    headline: "Change you can see",
    body: "Visible changes in muscle tone and posture become more likely.",
    strength:
      'The fast "newbie" neural gains start to level off around 12 weeks, so progress now depends on gradually making things harder.',
    mind: "Training starts to feel like part of your week rather than an extra task.",
    nextMove:
      "Keep adding small amounts of challenge: reps, sets, tempo, harder variations or more load.",
  },
  {
    dayThreshold: 182,
    timeframe: "6 months",
    headline: "It's a habit now",
    body: "Clearer changes in shape, posture and everyday energy for most people who train consistently.",
    strength:
      "You'll likely have outgrown 5 kg for most leg exercises. Heavier or adjustable weights keep progress going.",
    mind: "A Caltech study found the gym habit took about six months to form on average. Research also links resistance training to fewer depression and anxiety symptoms.",
    nextMove:
      "Set a new goal: a heavier goblet squat, full push-ups or a 60-second plank.",
  },
  {
    dayThreshold: 365,
    timeframe: "1 year",
    headline: "Strong is normal",
    body: "A year of consistent strength work and walking builds a fitter, more capable body. Progress is slower now but still real.",
    strength:
      "Much stronger than day one across every movement pattern: squat, hinge, push, pull, carry.",
    mind: "You're regularly meeting or beating the adult guideline of 2+ strength days and 150 active minutes a week.",
    nextMove: "Keep it varied: new programs, new skills, maybe a heavier kettlebell.",
  },
];

export const SAFETY_CHECKS: Array<{ text: string; kind: "do" | "stop" }> = [
  { text: "Check dumbbell collars and locks are secure before every session", kind: "do" },
  { text: "Clear the floor; keep pets and children away from moving weights", kind: "do" },
  { text: "Pick up and set down weights carefully. Never throw them", kind: "do" },
  { text: "Keep your spine neutral in hinges and rows; use a comfortable range", kind: "do" },
  {
    text: "Skip kettlebell swings for now. They're technical, and a light kettlebell is no reason to rush them",
    kind: "stop",
  },
  {
    text: "Stop for sharp pain, dizziness, chest pain or unusual breathlessness",
    kind: "stop",
  },
];

export const RECOVERY_TARGETS = [
  {
    value: "90–115 g",
    title: "Protein a day",
    detail:
      "A practical starting target, spread across meals. Chicken, eggs, Greek yogurt, milk, paneer, tofu, beans and lentils all count.",
  },
  {
    value: "7–9 h",
    title: "Sleep",
    detail: "Most nights. Your body recovers and adapts between sessions, not during them.",
  },
  {
    value: "7–10k",
    title: "Steps a day",
    detail:
      "Build toward this if it suits your schedule. Start lower and increase gradually.",
  },
  {
    value: "Sip",
    title: "Hydration",
    detail:
      "Drink regularly, especially around workouts. No supplements are needed to begin.",
  },
];

export const RESEARCH_SOURCES = [
  {
    title: "CDC: Physical activity guidelines for adults",
    url: "https://www.cdc.gov/physical-activity-basics/guidelines/adults.html",
    source: "CDC",
  },
  {
    title: "Institute of Human Anatomy: Neural adaptations to resistance training",
    url: "https://www.instituteofhumananatomy.com/blog/neural-adaptations-resistance-training",
    source: "IOHA",
  },
  {
    title: "BOXROX: How long to see muscle growth as a beginner",
    url: "https://www.boxrox.com/?p=238795",
    source: "BOXROX",
  },
  {
    title: "Peloton: What are newbie gains and how long do they last",
    url: "https://www.onepeloton.com/en-CA/blog/newbie-gains",
    source: "Peloton",
  },
  {
    title: "ACE: The science of habit formation (59–66 day median)",
    url: "https://www.acefitness.org/continuing-education/certified/march-2025/8825/the-science-of-habit-formation-a-guide-for-health-and-exercise-professionals/",
    source: "ACE Fitness",
  },
  {
    title: "Caltech: Gym habits take about six months to form",
    url: "https://neuroscience.caltech.edu/news/no-magic-number-for-time-it-takes-to-form-habits",
    source: "Caltech",
  },
  {
    title: "JAMA Psychiatry meta-analysis: resistance training and depressive symptoms",
    url: "https://pubmed.ncbi.nlm.nih.gov/29800984/",
    source: "PubMed",
  },
  {
    title: "Sports Medicine meta-analysis: resistance training and anxiety",
    url: "https://pubmed.ncbi.nlm.nih.gov/28819746/",
    source: "PubMed",
  },
  {
    title: "Harvard Health: The many benefits of the dead bug",
    url: "https://www.health.harvard.edu/exercise-and-fitness/the-many-benefits-of-the-dead-bug",
    source: "Harvard Health",
  },
  {
    title: "NASM: Dumbbell Romanian deadlift",
    url: "https://www.nasm.org/resource-center/exercise-library/dumbbell-romanian-deadlift",
    source: "NASM",
  },
];

export const ALL_UNIFIED_EXERCISES: UnifiedExerciseItem[] = [
  ...Object.values(MAIN_EXERCISES).map((m) => ({ kind: "main" as const, ...m })),
  ...BONUS_EXERCISES.map((b) => ({ kind: "bonus" as const, ...b })),
  ...SUPPORT_MOVES.map((s) => ({ kind: "support" as const, ...s })),
];

export function getExerciseBySlugOrId(slugOrId: string): UnifiedExerciseItem | undefined {
  const clean = slugOrId.toLowerCase();
  return ALL_UNIFIED_EXERCISES.find(
    (item) => item.slug === clean || item.id.toLowerCase() === clean
  );
}
