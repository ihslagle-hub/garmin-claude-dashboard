// Structured daily sessions (training_plan_days.sessions, jsonb).
// One day holds an array of sessions; strength sessions carry exercise rows.
// Days without `sessions` fall back to the plain-text `detail` column.
import type { Activity } from "./data";
import { bucketOf } from "./metrics";

/** One exercise row. Short keys keep the jsonb small. */
export type Ex = {
  b: string; // block: Warm-up, Main, Superset 1, Superset 2, Foot & calf, Finisher, Core
  n: string; // exercise name
  s: number; // sets
  r: number | string; // reps (or seconds / yards, see u)
  u?: "s" | "yd";
  ps?: 1; // per side / per leg / per arm
  l?: string; // load
  c?: string; // cue (overrides the default cue for this exercise)
  p?: string; // what was done last time, when it predates the plan
};

export type BikeSession = { type: "bike"; title: string; minutes: number; zone: string; key?: boolean; done?: string };
export type StrengthSession = { type: "strength"; title: string; when?: string; minutes: number; exercises: Ex[] };
export type MobilitySession = { type: "mobility"; title: string; minutes: number; focus?: string };
export type ListSession = { type: "test" | "review"; title: string; minutes?: number; items: string[] };
export type Session = BikeSession | StrengthSession | MobilitySession | ListSession;

export type PlanDay = {
  day: string; week_start: string; dow: string;
  run_miles: number; bike_min: number; strength_min: number;
  detail: string | null; critical: boolean; callout: string | null; pace_target: string | null;
  sessions?: Session[] | null;
};

export const ZONE_TARGET: Record<string, string> = {
  Z2: "Zone 2 · 158–212 W · HR 125–145",
  PZ: "Zone 3–4 · 213–297 W",
  PZM: "Zone 5–7 efforts · 298 W+, recover below 157 W",
  FTP: "Even, all-out 20 minutes",
};

export const DEFAULT_CUES: Record<string, string> = {
  "SL toe extension": "as your PT taught",
  "Short-foot hold": "dome the arch",
  "Banded lateral walk": "knees out, hips level",
  'SL box sit-to-stand (18" box)': "slow down, no plop",
  "Pull-up": "full hang to chin over",
  "Back squat": "2–3 reps in reserve",
  "Trap bar deadlift": "2–3 reps in reserve",
  "Incline bench press": "2–3 reps in reserve",
  "SL RDL": "hips square, soft knee",
  "Gorilla row": "hips still",
  "SL hip thrust": "pause at the top",
  "Vest push-up": "full lockout",
  "Bulgarian split squat": "slow down, 1-s pause",
  "Cossack squat": "heel down on bent leg",
  "SL step-up": "drive through the heel",
  "Barbell bent-over row": "flat back",
  "KB clean & press": "ribs down",
  "SL towel heel raise": "toes on rolled towel; 3 s up, 2 s hold, 3 s down",
  "SL straight-leg calf raise": "30-s hold at top of last rep",
  "SL eccentric heel drop": "off a step, 3-s lower",
  "Med ball rotational throw": "fast hips",
  "Suitcase carry": "tall, don't lean",
  "Farmer carry": "tall, quick feet",
  "Hanging knee raise": "no swing",
  "Side plank": "straight line",
};

export const KIND = {
  bike: { label: "Bike", color: "#fb923c", chip: "bg-orange-500/10 text-orange-200 border-orange-500/20" },
  strength: { label: "Strength", color: "#a78bfa", chip: "bg-violet-500/10 text-violet-200 border-violet-500/25" },
  mobility: { label: "Mobility", color: "#2dd4bf", chip: "bg-teal-500/10 text-teal-200 border-teal-500/20" },
  test: { label: "Test", color: "#fbbf24", chip: "bg-amber-400/10 text-amber-200 border-amber-400/30" },
  review: { label: "Review", color: "#fbbf24", chip: "bg-amber-400/10 text-amber-200 border-amber-400/30" },
} as const;

export function sessionsOf(d: { sessions?: unknown } | null | undefined): Session[] | null {
  const s = d?.sessions;
  return Array.isArray(s) && s.length ? (s as Session[]) : null;
}

export const isKey = (s: Session) => s.type === "bike" && !!s.key;

/** Short chip text: "PZ 60", "Long 120", "A · Squat · 70", "Yoga 15". */
export function chipText(s: Session): string {
  if (s.type === "bike") {
    if (s.zone === "FTP") return "FTP test";
    if (/long/i.test(s.title)) return `Long ride ${s.minutes}`;
    if (s.zone === "PZM") return `PZ Max ${s.minutes}`;
    if (s.zone === "PZ") return `PZ ${s.minutes}`;
    return `Z2 ${s.minutes}`;
  }
  if (s.type === "strength") {
    const m = s.title.match(/Strength\s+(\w)\s*[–-]\s*(.+?)\s+day/i);
    return m ? `${m[1]} · ${m[2]} · ${s.minutes}` : `${s.title} · ${s.minutes}`;
  }
  if (s.type === "mobility") return `${s.title} ${s.minutes}`;
  if (s.type === "test") return "Run test";
  return s.title;
}

function sideLabel(name: string): string {
  if (/row/i.test(name)) return " / arm";
  if (/^SL |bulgarian|step-up|toe extension/i.test(name)) return " / leg";
  if (/short-foot/i.test(name)) return " / foot";
  return " / side";
}

export function setsReps(e: Ex): string {
  const unit = e.u === "s" ? " s" : e.u === "yd" ? " yd" : "";
  return `${e.s} × ${e.r}${unit}${e.ps ? sideLabel(e.n) : ""}`;
}

/** Best-effort total pounds in a load string: "2×53-lb KB + 20-lb vest (126 lb)" → 126. */
export function loadLb(l?: string): number | null {
  if (!l) return null;
  const paren = l.match(/\((\d+)\s*lb\)/);
  if (paren) return Number(paren[1]);
  let total = 0;
  let found = false;
  const pair = l.match(/(\d+)\s*×\s*(\d+)-lb/);
  let rest = l;
  if (pair) {
    total += Number(pair[1]) * Number(pair[2]);
    found = true;
    rest = l.replace(pair[0], "");
  }
  for (const m of rest.matchAll(/(\d+)(?:-|\s)lb/g)) {
    total += Number(m[1]);
    found = true;
  }
  if (/vest/i.test(rest) && !/\d+-lb vest/i.test(rest) && found) total += 20;
  return found ? total : null;
}

/** The same exercise the last time it was prescribed before `day`. */
export function prevPrescribed(days: PlanDay[], day: string, name: string, nth: number): Ex | null {
  const earlier = days.filter((d) => d.day < day).sort((a, b) => b.day.localeCompare(a.day));
  for (const d of earlier) {
    for (const s of sessionsOf(d) ?? []) {
      if (s.type !== "strength") continue;
      const hits = s.exercises.filter((e) => e.n === name);
      if (hits.length) return hits[Math.min(nth, hits.length - 1)];
    }
  }
  return null;
}

export function describe(e: Ex): string {
  return `${e.l ?? "bodyweight"} · ${e.s}×${e.r}`;
}

/** "▲10 lb", "▲ reps", "▼" or null. */
export function change(cur: Ex, prev: Ex | null): { text: string; up: boolean } | null {
  if (!prev) return null;
  const a = loadLb(cur.l);
  const b = loadLb(prev.l);
  if (a != null && b != null && a !== b) return { text: `${a > b ? "▲" : "▼"}${Math.abs(a - b)} lb`, up: a > b };
  const vol = (e: Ex) => (typeof e.r === "number" ? e.s * e.r : NaN);
  const va = vol(cur);
  const vb = vol(prev);
  if (!isNaN(va) && !isNaN(vb) && va !== vb) return { text: va > vb ? "▲ volume" : "▼ volume", up: va > vb };
  return null;
}

const STRENGTH_TYPES = new Set(["strength_training", "fitness_equipment", "training", "strength", "hiit"]);
const MOBILITY_TYPES = new Set(["yoga", "pilates"]);

/** A Garmin activity on that date that matches the session's kind. */
export function doneMatch(activities: Activity[], day: string, s: Session): Activity | null {
  const same = activities.filter((a) => a.activity_date === day);
  const t = (a: Activity) => (a.activity_type ?? "").toLowerCase();
  if (s.type === "bike") return same.find((a) => bucketOf(a.activity_type) === "cycling") ?? null;
  if (s.type === "strength") return same.find((a) => STRENGTH_TYPES.has(t(a))) ?? null;
  if (s.type === "mobility") return same.find((a) => MOBILITY_TYPES.has(t(a))) ?? null;
  return null;
}

export function doneText(a: Activity): string {
  const bits: string[] = [];
  if (a.duration_s) bits.push(`${Math.round(a.duration_s / 60)} min`);
  if (a.avg_hr) bits.push(`HR ${a.avg_hr}`);
  return bits.join(" · ");
}

/** Blocks in first-seen order, each with its exercises. */
export function blocksOf(s: StrengthSession): { name: string; items: Ex[] }[] {
  const out: { name: string; items: Ex[] }[] = [];
  for (const e of s.exercises) {
    const last = out[out.length - 1];
    if (last && last.name === e.b) last.items.push(e);
    else out.push({ name: e.b, items: [e] });
  }
  return out;
}

export const BLOCK_NOTE: Record<string, string> = {
  "Warm-up": "foot & hip, straight through, ~6 min",
  Main: "rest 2–3 min between sets",
  "Superset 1": "alternate the two, 60–90 s rest",
  "Superset 2": "alternate the two, 60–90 s rest",
  "Foot & calf": "never skipped",
  Core: "",
  Finisher: "",
};
