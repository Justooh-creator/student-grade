import { useCallback, useEffect, useRef, useState } from "react";
import { parseTermDate } from "./attendanceFill";
import { getClassLevel, isJhs, isKg, schoolClassIds, type ClassId } from "./ges";
import type { School } from "./store";

export const TT_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;
export type Period = { start: string; end: string; label: string; isBreak?: boolean; isActivity?: boolean };
/** cells[day][periodIndex] = subject */
export type Timetable = { periods: Period[]; cells: Record<string, string[]> };

const BREAKS = ["Assembly / Worship", "Snack Break", "Lunch Break", "Closing / Dismissal"];
const isBreakLabel = (s: string) => BREAKS.includes(s);

function slots(kind: "kg" | "primary" | "jhs"): Period[] {
  // KG closes at 1:00 PM
  const kg: Period[] = [
    { start: "08:00", end: "08:30", label: "Assembly / Worship", isBreak: true },
    { start: "08:30", end: "09:10", label: "P1" },
    { start: "09:10", end: "09:50", label: "P2" },
    { start: "09:50", end: "10:20", label: "Snack Break", isBreak: true },
    { start: "10:20", end: "11:00", label: "P3" },
    { start: "11:00", end: "11:40", label: "P4" },
    { start: "11:40", end: "12:10", label: "Lunch Break", isBreak: true },
    { start: "12:10", end: "12:40", label: "P5" },
    { start: "12:40", end: "13:00", label: "Closing / Dismissal", isBreak: true },
  ];
  // Primary closes at 1:30 PM
  const primary: Period[] = [
    { start: "07:30", end: "08:00", label: "Assembly / Worship", isBreak: true },
    { start: "08:00", end: "08:50", label: "P1" },
    { start: "08:50", end: "09:40", label: "P2" },
    { start: "09:40", end: "10:10", label: "Snack Break", isBreak: true },
    { start: "10:10", end: "11:00", label: "P3" },
    { start: "11:00", end: "11:50", label: "P4" },
    { start: "11:50", end: "12:20", label: "Lunch Break", isBreak: true },
    { start: "12:20", end: "13:10", label: "P5" },
    { start: "13:10", end: "13:30", label: "Closing / Dismissal", isBreak: true },
  ];
  // JHS closes at 3:00 PM
  const jhs: Period[] = [
    { start: "07:30", end: "08:00", label: "Assembly / Worship", isBreak: true },
    { start: "08:00", end: "09:00", label: "P1" },
    { start: "09:00", end: "10:00", label: "P2" },
    { start: "10:00", end: "10:30", label: "Snack Break", isBreak: true },
    { start: "10:30", end: "11:30", label: "P3" },
    { start: "11:30", end: "12:30", label: "P4" },
    { start: "12:30", end: "13:10", label: "Lunch Break", isBreak: true },
    { start: "13:10", end: "14:10", label: "P5" },
    { start: "14:10", end: "15:00", label: "P6" },
  ];
  return kind === "kg" ? kg : kind === "jhs" ? jhs : primary;
}

export type TimetableLevel = "kg" | "primary" | "jhs";
export const levelOf = (classId: ClassId): TimetableLevel => (isKg(classId) ? "kg" : isJhs(classId) ? "jhs" : "primary");
export const LEVEL_NAMES: Record<TimetableLevel, string> = { kg: "Kindergarten", primary: "Primary", jhs: "Junior High" };
/** Standard opening and closing time per level (schools can change them). */
export const LEVEL_HOURS: Record<TimetableLevel, { open: string; close: string }> = {
  kg: { open: "08:00", close: "13:00" },
  primary: { open: "07:30", close: "13:30" },
  jhs: { open: "07:30", close: "15:00" },
};

const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * Move a timetable to new opening/closing times. Breaks keep their length;
 * lessons stretch or shrink to fill the day; times round to 5 minutes.
 * Returns null when the times are invalid or too short for the breaks.
 */
export function retimeTimetable(tt: Timetable, open: string, close: string): Timetable | null {
  const ps = tt.periods;
  const first = ps[0];
  const last = ps[ps.length - 1];
  if (!first || !last || !/^\d{2}:\d{2}$/.test(open) || !/^\d{2}:\d{2}$/.test(close)) return null;
  const o = toMin(open), c = toMin(close);
  if (c <= o) return null;
  let fixed = 0, lessons = 0;
  ps.forEach((p, i) => {
    const d = Math.max(0, toMin(p.end) - toMin(p.start));
    const gap = i === 0 ? 0 : Math.max(0, toMin(p.start) - toMin(ps[i - 1]!.end));
    fixed += gap;
    if (p.isBreak || p.isActivity) fixed += d; else lessons += d;
  });
  const room = c - o - fixed;
  if (lessons === 0 || room < 5) return null;
  const factor = room / lessons;
  const r5 = (m: number) => Math.round(m / 5) * 5;
  let cur = o;
  const periods = ps.map((p, i) => {
    const d = Math.max(0, toMin(p.end) - toMin(p.start));
    const gap = i === 0 ? 0 : Math.max(0, toMin(p.start) - toMin(ps[i - 1]!.end));
    const s0 = cur + gap;
    cur = s0 + (p.isBreak || p.isActivity ? d : d * factor);
    const end = i === ps.length - 1 ? c : r5(cur);
    return { ...p, start: hhmm(r5(s0)), end: hhmm(end) };
  });
  return { periods, cells: tt.cells };
}

/** Who may edit a class timetable: offline users, the headteacher, or a teacher assigned to that class. */
export function canEditTimetable(input: { inSchool: boolean; role?: string | undefined; userId?: string | undefined; assignments?: Record<string, string[]> | undefined; classId: string }): boolean {
  if (!input.inSchool) return true;
  if (input.role === "headteacher") return true;
  return !!input.userId && (input.assignments?.[input.classId] ?? []).includes(input.userId);
}

/** Default GES/NaCCA-style weekly timetable for a class (school can edit). */
export function defaultTimetable(classId: ClassId): Timetable {
  const periods = slots(levelOf(classId));
  const subs = getClassLevel(classId).subjects;
  const core = subs.slice(0, 2); // English & Maths come daily
  const others = subs.slice(2);
  const cells: Record<string, string[]> = {};
  let k = 0;
  TT_DAYS.forEach((day, di) => {
    let lesson = 0;
    cells[day] = periods.map((p) => {
      if (p.isBreak) return p.label;
      const idx = lesson++;
      if (idx < core.length) return core[(idx + di) % core.length]!;
      return others[k++ % others.length]!;
    });
  });
  return { periods, cells };
}

export function getTimetable(school: School, classId: ClassId): Timetable {
  return school.timetables?.[classId] ?? defaultTimetable(classId);
}

const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return (h ?? 0) * 60 + (m ?? 0); };

export const CUSTOM_PERIOD_PRESETS = ["Worship", "PLC", "Assembly", "Guidance & Counselling", "Clubs", "Library", "Sports"] as const;
export const CUSTOM_PERIOD_DURATIONS = [15, 30, 40, 45, 60] as const;
/** Lengths offered when a period is given its own duration (any exact time can still be typed). */
export const PERIOD_LENGTHS = [15, 20, 30, 35, 40, 45, 50, 60, 70, 80, 90, 120] as const;

/** Named non-subject activities share the timetable's existing save and time-edit flow. */
export function addCustomPeriod(tt: Timetable, name: string, minutes = 40): Timetable | null {
  const label = name.trim();
  const start = tt.periods.at(-1)?.end ?? "08:00";
  if (!label || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !Number.isInteger(minutes) || minutes <= 0) return null;
  const end = toMin(start) + minutes;
  if (end >= 24 * 60) return null;
  return {
    periods: [...tt.periods, { start, end: hhmm(end), label, isActivity: true }],
    cells: Object.fromEntries(TT_DAYS.map((day) => [day, [...(tt.cells[day] ?? []), label]])),
  };
}

/** Change one exact start/end time and carry the adjustment through the rest of the day. */
export function cascadePeriodTime(tt: Timetable, index: number, key: "start" | "end", value: string): Timetable | null {
  const original = tt.periods[index];
  if (!original || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const oldStart = toMin(original.start);
  const oldEnd = toMin(original.end);
  const start = key === "start" ? toMin(value) : oldStart;
  const end = key === "end" ? toMin(value) : toMin(value) + (oldEnd - oldStart);
  const previous = tt.periods[index - 1];
  if (end <= start || end > 24 * 60 || (previous && start < toMin(previous.end))) return null;
  const shift = end - oldEnd;
  const periods = tt.periods.map((period, i) => {
    if (i < index) return { ...period };
    if (i === index) return { ...period, start: hhmm(start), end: hhmm(end) };
    const movedStart = toMin(period.start) + shift;
    const movedEnd = toMin(period.end) + shift;
    return { ...period, start: hhmm(movedStart), end: hhmm(movedEnd) };
  });
  return validTimetableTimes({ ...tt, periods }) ? { ...tt, periods } : null;
}

/** Give one period its own length (e.g. 45 minutes or 1 hour); later periods move to follow it. */
export function setPeriodMinutes(tt: Timetable, index: number, minutes: number): Timetable | null {
  const period = tt.periods[index];
  if (!period || !Number.isInteger(minutes) || minutes <= 0) return null;
  const end = toMin(period.start) + minutes;
  if (end >= 24 * 60) return null;
  return cascadePeriodTime(tt, index, "end", hhmm(end));
}

export function validTimetableTimes(tt: Timetable): boolean {
  let previousEnd = -1;
  for (const period of tt.periods) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(period.start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(period.end)) return false;
    const start = toMin(period.start), end = toMin(period.end);
    if (start < previousEnd || end <= start) return false;
    previousEnd = end;
  }
  return tt.periods.length > 0;
}

export const periodMinutes = (period: Period): number => Math.max(0, toMin(period.end) - toMin(period.start));

export const fmt12 = (t: string) => { const m = toMin(t); const h = Math.floor(m / 60); return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`; };

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * True from the day after the vacation date until the day before reopening.
 * Without a later reopening date the break is assumed to last at most 45 days,
 * so an old vacation date can never silence reminders for a whole new term.
 */
export function onVacation(school: Pick<School, "vacationDate" | "reopeningDate">, now = new Date()): boolean {
  const vacation = parseTermDate(school.vacationDate);
  if (!vacation) return false;
  const today = dayKey(now);
  if (today <= vacation) return false;
  const reopening = parseTermDate(school.reopeningDate);
  if (reopening && reopening > vacation) return today < reopening;
  const limit = new Date(`${vacation}T00:00:00`);
  limit.setDate(limit.getDate() + 45);
  return today <= dayKey(limit);
}

/** Lesson reminders rest during vacation unless the school keeps them on for holiday classes. */
export const lessonRemindersPaused = (school: Pick<School, "vacationDate" | "reopeningDate" | "vacationReminders">, now = new Date()): boolean =>
  !school.vacationReminders && onVacation(school, now);

export type LessonAlert = { classId: ClassId; className: string; subject: string; start: string; minutes: number };

/** Basic 7–9 lessons the given teacher is assigned to, starting within `within` minutes. */
export function upcomingLessons(school: School, userId: string | null | undefined, now = new Date(), within = 10): LessonAlert[] {
  if (!userId || lessonRemindersPaused(school, now)) return [];
  const day = TT_DAYS[now.getDay() - 1];
  if (!day) return [];
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out: LessonAlert[] = [];
  for (const c of schoolClassIds(school)) {
    if (!isJhs(c)) continue;
    const subs = school.subjectAssignments?.[c] ?? {};
    const tt = getTimetable(school, c);
    tt.periods.forEach((p, i) => {
      const subject = tt.cells[day]?.[i] ?? "";
      if (p.isBreak || p.isActivity || !subject || isBreakLabel(subject)) return;
      if (!(subs[subject] ?? []).includes(userId)) return;
      const diff = toMin(p.start) - nowMin;
      if (diff >= 0 && diff <= within) out.push({ classId: c, className: getClassLevel(c).name, subject, start: p.start, minutes: diff });
    });
  }
  return out;
}

const lessonKey = (a: LessonAlert) => `${new Date().toDateString()}-${a.classId}-${a.start}`;
const seenKey = (a: LessonAlert) => `edureport-lesson-seen-${lessonKey(a)}`;
/** Phone notifications still on screen, so viewing a lesson can clear its notification too. */
const shown = new Map<string, Notification>();

function markLessonsSeen(list: LessonAlert[]) {
  for (const a of list) {
    try { localStorage.setItem(seenKey(a), "1"); } catch { /* ignore */ }
    const key = lessonKey(a);
    try { shown.get(key)?.close(); } catch { /* ignore */ }
    shown.delete(key);
  }
}

/**
 * Re-checks every 30s and fires a phone notification once per lesson (if allowed).
 * A reminder the teacher has tapped or viewed is gone for the day; opening the timetable
 * (`viewing`) counts as viewing the reminders showing at that moment.
 */
export function useLessonAlerts(school: School, userId: string | null | undefined, viewing = false) {
  const [alerts, setAlerts] = useState<LessonAlert[]>([]);
  const opened = useRef(false);
  const dismiss = useCallback((list: LessonAlert[]) => {
    markLessonsSeen(list);
    const gone = new Set(list.map(lessonKey));
    setAlerts((cur) => cur.filter((a) => !gone.has(lessonKey(a))));
  }, []);
  useEffect(() => {
    if (!userId) { setAlerts([]); return; }
    const tick = () => {
      let list = upcomingLessons(school, userId).filter((a) => !localStorage.getItem(seenKey(a)));
      if (viewing && !opened.current) { markLessonsSeen(list); list = []; }
      opened.current = true;
      setAlerts(list);
      for (const a of list) {
        const key = `edureport-lesson-${lessonKey(a)}`;
        if (localStorage.getItem(key)) continue;
        localStorage.setItem(key, "1");
        try {
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            const n = new Notification("Lesson reminder", { body: `${a.className} — ${a.subject} begins at ${fmt12(a.start)}` });
            shown.set(lessonKey(a), n);
            n.onclick = () => { window.focus(); dismiss([a]); };
          }
        } catch { /* ignore */ }
      }
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [school, userId, viewing, dismiss]);
  return { alerts, dismiss };
}
