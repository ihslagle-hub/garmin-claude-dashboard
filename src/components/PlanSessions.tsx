// Training Plan building blocks: session chips, the day strip, the Today card
// and the session detail (bike target or strength tables).
import { useState } from "react";
import type { Activity } from "../lib/data";
import {
  BLOCK_NOTE, DEFAULT_CUES, KIND, ZONE_TARGET, blocksOf, change, chipText, doneMatch, doneText,
  prevPrescribed, sessionsOf, setsReps, type PlanDay, type Session, type StrengthSession,
} from "../lib/sessions";

const md = (s: string) =>
  new Date(`${s}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const longDate = (s: string) =>
  new Date(`${s}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

export type Pick = { day: string; idx: number } | null;

function Chip({ s, done, selected, onClick }: { s: Session; done: boolean; selected: boolean; onClick: () => void }) {
  const k = KIND[s.type];
  const key = s.type === "bike" && s.key;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex min-h-[36px] w-full items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-left text-[12.5px] font-medium ${k.chip} ${selected ? "ring-2 ring-white/60" : ""}`}
    >
      <span className="min-w-0 truncate">{key ? "★ " : ""}{chipText(s)}</span>
      {done && <span className="shrink-0 text-emerald-400" aria-label="done">✓</span>}
    </button>
  );
}

export function DayStrip({ days, today, activities, pick, onPick }: {
  days: PlanDay[]; today: string; activities: Activity[]; pick: Pick; onPick: (p: Pick) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {days.map((d) => {
        const list = sessionsOf(d) ?? [];
        const isToday = d.day === today;
        const past = d.day < today;
        return (
          <div
            key={d.day}
            className={`flex min-w-[120px] flex-1 basis-[120px] flex-col gap-1.5 rounded-xl border p-2 ${
              isToday ? "border-amber-400/70 bg-amber-400/[0.05]" : "border-slate-800 bg-slate-950/30"
            }`}
          >
            <div className={`text-[11px] ${isToday ? "text-amber-300" : "text-slate-500"}`}>
              <span className={`font-semibold ${isToday ? "" : "text-slate-200"}`}>{d.dow}</span> {md(d.day)}
              {isToday ? " · Today" : ""}
            </div>
            {!list.length && (
              <div className="rounded-lg border border-dashed border-slate-700 px-2 py-1.5 text-[12px] text-slate-500">
                {d.detail ? d.detail.split(" · ")[0] : "Rest"}
              </div>
            )}
            {list.map((s, i) => (
              <Chip
                key={i}
                s={s}
                done={(past || isToday) && !!doneMatch(activities, d.day, s)}
                selected={pick?.day === d.day && pick.idx === i}
                onClick={() => onPick(pick?.day === d.day && pick.idx === i ? null : { day: d.day, idx: i })}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}

function StrengthDetail({ s, day, allDays }: { s: StrengthSession; day: string; allDays: PlanDay[] }) {
  const seen: Record<string, number> = {};
  return (
    <div className="space-y-4">
      {blocksOf(s).map((blk, bi) => (
        <section key={blk.name + bi}>
          <h4 className="mb-1.5 text-[13px] font-semibold text-slate-100">
            {bi + 1} · {blk.name}
            {BLOCK_NOTE[blk.name] ? <span className="font-normal text-slate-500"> · {BLOCK_NOTE[blk.name]}</span> : null}
          </h4>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full min-w-[560px] border-collapse text-[13px]">
              <thead>
                <tr className="bg-slate-950/50 text-left text-[10.5px] uppercase tracking-wider text-slate-500">
                  <th scope="col" className="w-[30%] px-3 py-2 font-semibold">Exercise</th>
                  <th scope="col" className="w-[16%] px-3 py-2 font-semibold">Sets × reps</th>
                  <th scope="col" className="w-[20%] px-3 py-2 font-semibold">Load</th>
                  <th scope="col" className="w-[16%] px-3 py-2 font-semibold">Last time</th>
                  <th scope="col" className="w-[18%] px-3 py-2 font-semibold">Cue</th>
                </tr>
              </thead>
              <tbody>
                {blk.items.map((e, i) => {
                  const nth = seen[e.n] ?? 0;
                  seen[e.n] = nth + 1;
                  const prev = blk.name === "Warm-up" ? null : prevPrescribed(allDays, day, e.n, nth);
                  const ch = change(e, prev);
                  const main = blk.name === "Main" && !/pull-up/i.test(e.n);
                  return (
                    <tr key={e.n + i} className="border-t border-slate-800/80 align-top">
                      <th scope="row" className={`px-3 py-2 text-left ${main ? "font-semibold text-white" : "font-medium text-slate-200"}`}>{e.n}</th>
                      <td className={`px-3 py-2 ${main ? "font-semibold text-white" : "text-slate-300"}`}>{setsReps(e)}</td>
                      <td className={`px-3 py-2 ${main ? "font-semibold text-white" : "text-slate-300"}`}>
                        {e.l ?? "bodyweight"}
                        {ch && <span className={`ml-1.5 text-[11.5px] font-semibold ${ch.up ? "text-emerald-400" : "text-sky-300"}`}>{ch.text}</span>}
                      </td>
                      <td className="px-3 py-2 text-slate-400">
                        {e.p ?? (prev ? `${prev.l ?? "BW"} · ${prev.s}×${prev.r}` : blk.name === "Warm-up" ? "—" : "New")}
                      </td>
                      <td className="px-3 py-2 text-slate-400">{e.c ?? DEFAULT_CUES[e.n] ?? ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <p className="rounded-lg bg-slate-950/40 px-3 py-2 text-[12.5px] text-slate-400">
        Main lift: every rep at RPE 8 or easier → it goes up next time. Single-leg and calf work: go up only if pain stays ≤2/10 and next-morning first steps feel no worse.
      </p>
    </div>
  );
}

export function SessionDetail({ d, s, allDays, activities, today, onClose }: {
  d: PlanDay; s: Session; allDays: PlanDay[]; activities: Activity[]; today: string; onClose?: () => void;
}) {
  const k = KIND[s.type];
  const done = d.day <= today ? doneMatch(activities, d.day, s) : null;
  return (
    <div className="mt-3 rounded-xl border border-slate-700/80 bg-slate-950/40 p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: k.color }}>
            {k.label} · {longDate(d.day)}{s.type === "strength" && s.when ? ` · ${s.when}` : ""}
          </div>
          <h3 className="font-display text-lg font-semibold text-white">
            {s.title}{s.minutes ? <span className="text-sm font-normal text-slate-400"> · {s.minutes} min</span> : null}
          </h3>
          {done && <div className="text-[13px] font-medium text-emerald-400">✓ Done · {doneText(done)}</div>}
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="min-h-[36px] rounded-lg border border-slate-700 px-3 text-xs font-medium text-slate-300">
            Close
          </button>
        )}
      </div>
      {s.type === "bike" && (
        <div className="space-y-1 text-[13.5px] text-slate-300">
          <div>Target: <span className="text-white">{ZONE_TARGET[s.zone] ?? s.zone}</span></div>
          {d.callout && <div className="text-slate-400">{d.callout}</div>}
          {s.done && <div className="text-slate-400">Logged: {s.done}</div>}
        </div>
      )}
      {s.type === "strength" && <StrengthDetail s={s} day={d.day} allDays={allDays} />}
      {s.type === "mobility" && <div className="text-[13.5px] text-slate-300">Focus: {s.focus ?? "full body"}</div>}
      {(s.type === "test" || s.type === "review") && (
        <ul className="list-disc space-y-1 pl-5 text-[13.5px] text-slate-300">
          {s.items.map((t) => <li key={t}>{t}</li>)}
        </ul>
      )}
    </div>
  );
}

function summary(s: Session): string {
  if (s.type === "bike") return ZONE_TARGET[s.zone] ?? s.zone;
  if (s.type === "mobility") return s.focus ?? "";
  if (s.type !== "strength") return s.items.join(" · ");
  const work = s.exercises.filter((e) => e.b !== "Warm-up" && !/pull-up/i.test(e.n));
  const head = work.slice(0, 3).map((e) => (e.b === "Main" ? `${e.n} ${e.l ?? ""} ${e.s}×${e.r}` : e.n));
  const more = work.length - head.length;
  return head.join(" · ") + (more > 0 ? ` · +${more} more` : "");
}

/** Today's sessions, big and first. Tapping one opens its detail inline. */
export function TodayCard({ days, today, activities }: { days: PlanDay[]; today: string; activities: Activity[] }) {
  const d = days.find((x) => x.day === today);
  const list = d ? sessionsOf(d) : null;
  const [open, setOpen] = useState<number | null>(null);
  if (!d || !list) return null;
  return (
    <div className="mb-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">TODAY</span>
        <span className="font-display text-base font-semibold text-white">{longDate(d.day)}</span>
      </div>
      <div className="flex flex-wrap gap-3">
        {list.map((s, i) => {
          const k = KIND[s.type];
          const done = doneMatch(activities, d.day, s);
          const sub = summary(s);
          return (
            <div key={i} className="min-w-[260px] flex-1 basis-[300px] rounded-xl border border-slate-800 bg-slate-950/40 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: k.color }}>
                  {k.label}{s.type === "strength" && s.when ? ` · ${s.when}` : ""}
                </div>
                {done ? <span className="text-[12px] font-semibold text-emerald-400">✓ Done</span> : null}
              </div>
              <div className="mt-0.5 font-display text-[17px] font-semibold text-white">
                {s.title}{s.minutes ? <span className="font-normal text-slate-400"> · {s.minutes} min</span> : null}
              </div>
              <div className="mt-1 text-[13px] text-slate-400">{sub}</div>
              {done && <div className="mt-1 text-[13px] text-slate-300">Actual: {doneText(done)}</div>}
              {(s.type === "strength" || s.type === "test") && (
                <button
                  type="button"
                  onClick={() => setOpen(open === i ? null : i)}
                  className="mt-3 min-h-[40px] rounded-lg bg-violet-500 px-4 text-[13px] font-semibold text-white"
                >
                  {open === i ? "Hide workout" : "Open workout"}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {open != null && list[open] && (
        <SessionDetail d={d} s={list[open]} allDays={days} activities={activities} today={today} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
