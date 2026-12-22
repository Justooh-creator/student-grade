/**
 * Multi-term records. A learner's top-level marks, attendance, remarks and report fees always belong to the
 * school's working term; every other term is kept under `terms["<year> <term>"]`. Switching term swaps the
 * two, so nothing is ever erased. `swapStudentTerm` mirrors the database function public.term_swap_student
 * exactly (used by switch_school_term); keep the two identical.
 */
import type { AppData, School, Student } from "./store";

export const TERM_FIELDS = ["scores", "attendance", "conduct", "interest", "remark", "headRemark", "promotion", "fees"] as const;
export const TERM_NAMES = ["Term 1", "Term 2", "Term 3"] as const;
const DEFAULT_YEAR = "2026/2027";
const DEFAULT_TERM = "Term 1";

type Rec = Record<string, unknown>;
const isObj = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);

/** Same key the print licence uses, e.g. "2026/2027 Term 1". */
export function termKey(year?: string | null, term?: string | null): string {
  return `${year || DEFAULT_YEAR} ${term || DEFAULT_TERM}`;
}
export const schoolTermKey = (school: Pick<School, "academicYear" | "term">) => termKey(school.academicYear, school.term);

export function termOrder(key: string): number {
  const y = /^(\d{4})/.exec(key)?.[1];
  const t = /Term ([123])$/.exec(key)?.[1];
  return (y ? Number(y) : 0) * 10 + (t ? Number(t) : 0);
}

/** Amount text ("GH₵ 1,250.5") to whole pesewas; anything unreadable counts as zero. */
export function termPesewas(v: unknown): number {
  const m = /[0-9]+(\.[0-9]+)?/.exec(String(v ?? "").replace(/,/g, ""))?.[0];
  if (!m) return 0;
  const [whole = "0", frac = ""] = m.split(".");
  return Number(whole.slice(0, 12)) * 100 + Number(frac.slice(0, 2).padEnd(2, "0"));
}

/** Fees carried into a new term: everything owed becomes starting arrears, the old next-term fee becomes levies. */
export function rolledFees(fees: unknown): { arrears?: string; levies?: string } | null {
  if (!isObj(fees)) return null;
  const items = Array.isArray(fees["items"]) ? fees["items"] : [];
  const owed = termPesewas(fees["arrears"]) + termPesewas(fees["levies"])
    + items.reduce<number>((sum, i) => sum + (isObj(i) ? termPesewas(i["amount"]) : 0), 0);
  const next = String(fees["nextTerm"] ?? "").replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, "");
  const out: { arrears?: string; levies?: string } = {};
  if (owed > 0) out.arrears = `${Math.floor(owed / 100)}.${String(owed % 100).padStart(2, "0")}`;
  if (next) out.levies = next;
  return out.arrears || out.levies ? out : null;
}

/** True when a term record holds marks, attendance, conduct, interest, remarks or promotion (fees alone do not count). */
export function hasTermWork(record: unknown): boolean {
  if (!isObj(record)) return false;
  const scores = isObj(record["scores"]) ? record["scores"] : {};
  for (const entry of Object.values(scores)) {
    if (isObj(entry) && Object.values(entry).some((v) => v !== null && v !== undefined && v !== "")) return true;
  }
  return ["attendance", "conduct", "interest", "remark", "headRemark", "promotion"].some((k) => {
    const v = record[k];
    return v !== null && v !== undefined && String(v) !== "";
  });
}

/** Store the working term under `oldKey` and bring `newKey` (saved earlier, or fresh) to the top level. */
export function swapStudentTerm<T extends object>(student: T, oldKey: string, newKey: string, forward: boolean, discardOld: boolean): T {
  const rec = student as unknown as Rec;
  const next: Rec = { ...rec };
  const terms: Rec = isObj(rec["terms"]) ? { ...rec["terms"] } : {};
  delete next["terms"];
  const stash: Rec = {};
  for (const f of TERM_FIELDS) {
    if (f in rec && rec[f] !== undefined) stash[f] = rec[f];
    delete next[f];
  }
  let load: Rec | null = isObj(terms[newKey]) ? terms[newKey] : null;
  delete terms[oldKey];
  delete terms[newKey];
  if (!discardOld && Object.keys(stash).length) terms[oldKey] = stash;
  if (!load) {
    load = {};
    const fees = forward ? rolledFees(stash["fees"]) : null;
    if (fees) load["fees"] = fees;
  }
  Object.assign(next, load);
  if (Object.keys(terms).length) next["terms"] = terms;
  return next as unknown as T;
}

/** Closed-term list after a switch; mirrors the rule in public.switch_school_term. */
export function nextClosedTerms(closed: readonly string[], oldKey: string, newKey: string, forward: boolean, discardOld: boolean): string[] {
  if (forward) return closed.includes(oldKey) ? [...closed] : [...closed, oldKey];
  const laterClosed = closed.some((c) => c !== newKey && termOrder(c) > termOrder(newKey));
  return discardOld && !laterClosed ? closed.filter((c) => c !== newKey) : [...closed];
}

/** Term switch for a device that is not connected to a school; connected schools switch on the server. */
export function switchTermLocal(data: AppData, term: string, year: string): AppData {
  const oldKey = schoolTermKey(data.school);
  const newKey = termKey(year, term);
  if (oldKey === newKey) return data;
  const forward = termOrder(newKey) > termOrder(oldKey);
  const discardOld = !forward && !data.students.some(hasTermWork);
  const closed = Array.isArray(data.school.closedTerms) ? data.school.closedTerms : [];
  return {
    ...data,
    school: { ...data.school, term, academicYear: year, closedTerms: nextClosedTerms(closed, oldKey, newKey, forward, discardOld) },
    students: data.students.map((s) => swapStudentTerm(s, oldKey, newKey, forward, discardOld)),
  };
}

/** A term left for a later one is view only: its records can be read but not edited. */
export function isTermClosed(school: Pick<School, "academicYear" | "term" | "closedTerms">): boolean {
  return Array.isArray(school.closedTerms) && school.closedTerms.includes(schoolTermKey(school));
}

export function closedTermLabel(school: Pick<School, "term">): string {
  return `🔒 ${school.term || DEFAULT_TERM} Closed — View Only (Payment required to unlock printing)`;
}

/** Whether a learner edit touches the working term's records (identity edits are always allowed). */
export function touchesTermRecords(patch: object): boolean {
  return TERM_FIELDS.some((f) => f in patch);
}

/** Every term this data holds records for, working term included, oldest first. */
export function knownTermKeys(data: AppData): string[] {
  const keys = new Set<string>([schoolTermKey(data.school)]);
  for (const s of data.students) {
    const terms = (s as unknown as Rec)["terms"];
    if (isObj(terms)) Object.keys(terms).forEach((k) => keys.add(k));
  }
  return [...keys].sort((a, b) => termOrder(a) - termOrder(b));
}

/** One learner as they stood in a given term: identity plus only that term's records. */
export function studentForTerm(student: Student, key: string, workingKey: string): Student {
  const rec = student as unknown as Rec;
  const out: Rec = { ...rec };
  delete out["terms"];
  if (key === workingKey) return out as unknown as Student;
  for (const f of TERM_FIELDS) delete out[f];
  const terms = isObj(rec["terms"]) ? rec["terms"] : {};
  const saved = isObj(terms[key]) ? terms[key] : {};
  return { scores: {}, attendance: "", conduct: "", interest: "", remark: "", ...out, ...saved } as unknown as Student;
}

/** Put one term's records from a backup back where they belong without touching any other term. */
export function restoreStudentTerm(existing: Student | undefined, fromBackup: Student, key: string, workingKey: string): Student {
  const src = fromBackup as unknown as Rec;
  const record: Rec = {};
  for (const f of TERM_FIELDS) if (f in src && src[f] !== undefined) record[f] = src[f];
  const identity: Rec = { ...src };
  for (const f of TERM_FIELDS) delete identity[f];
  delete identity["terms"];
  const cur = (existing ?? {}) as unknown as Rec;
  const terms: Rec = isObj(cur["terms"]) ? { ...cur["terms"] } : {};
  if (key === workingKey) {
    const next: Rec = { ...cur, ...identity };
    for (const f of TERM_FIELDS) delete next[f];
    Object.assign(next, { scores: {}, attendance: "", conduct: "", interest: "", remark: "" }, record);
    if (Object.keys(terms).length) next["terms"] = terms; else delete next["terms"];
    return next as unknown as Student;
  }
  if (Object.keys(record).length) terms[key] = record;
  const base: Rec = existing ? { ...cur } : { scores: {}, attendance: "", conduct: "", interest: "", remark: "", ...identity };
  return { ...base, terms } as unknown as Student;
}
