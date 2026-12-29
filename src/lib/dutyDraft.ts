import type { DutyEntry } from "./dutyRoster";

/** The headteacher's unpublished duty plan, kept apart from published rosters so staff and reminders never read it. */
export type DutyDraft = { week1: string; weeks: string[]; plan: Record<string, DutyEntry[]>; notes: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: unknown) => (typeof v === "string" ? v : "");

export function buildDutyDraft(week1: string, weeks: string[], plan: Record<string, DutyEntry[]>, notes: string): DutyDraft {
  return { week1, weeks: [...weeks], plan: Object.fromEntries(weeks.map((ws) => [ws, plan[ws] ?? []])), notes };
}

/** Reads a stored draft; anything malformed or empty counts as "no draft". */
export function parseDutyDraft(raw: unknown): DutyDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const weeks = Array.isArray(o["weeks"]) ? o["weeks"].filter((w): w is string => typeof w === "string" && DATE.test(w)) : [];
  if (!weeks.length) return null;
  const rawPlan = o["plan"] && typeof o["plan"] === "object" ? (o["plan"] as Record<string, unknown>) : {};
  const plan: Record<string, DutyEntry[]> = {};
  for (const ws of weeks) {
    const list = rawPlan[ws];
    plan[ws] = Array.isArray(list)
      ? list.filter((e): e is Record<string, unknown> => !!e && typeof e === "object").map((e) => ({
          day: text(e["day"]), duty: text(e["duty"]), time: text(e["time"]), location: text(e["location"]), teacherId: text(e["teacherId"]), teacherName: text(e["teacherName"]),
        }))
      : [];
  }
  const week1 = text(o["week1"]);
  return { week1: DATE.test(week1) ? week1 : weeks[0]!, weeks, plan, notes: text(o["notes"]) };
}
