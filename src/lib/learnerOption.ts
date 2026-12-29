import { ordinal } from "./ges";

/**
 * One line of the SBA learner list: roll number, name, admission number and,
 * for ranked classes, the class position ("—" until the learner has marks).
 * KG classes pass `ranked: false` and keep the plain line.
 */
export function learnerOptionLabel(o: { roll: number; name: string; admissionNo?: string | null | undefined; ranked: boolean; position?: number | null | undefined }) {
  const base = `${o.roll}. ${o.name}${o.admissionNo ? ` (${o.admissionNo})` : ""}`;
  if (!o.ranked) return base;
  return `${base} — ${o.position ? ordinal(o.position) : "—"}`;
}
