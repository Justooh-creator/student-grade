/** SPIP & Capitation Grant: enrolment, budget and cash-book sums. Money is added in pesewas to avoid rounding drift. */
export const SPIP_CATEGORIES = [
  { key: "tlm", label: "Teaching & Learning Materials (TLMs)", short: "TLMs" },
  { key: "inset", label: "School-Based In-Service Training (INSET / PLC)", short: "INSET / PLC" },
  { key: "repairs", label: "Minor Repairs & Infrastructure Maintenance", short: "Minor Repairs" },
  { key: "sports", label: "Sports & Culture", short: "Sports & Culture" },
  { key: "sanitation", label: "Sanitation, Health & Environment", short: "Sanitation & Health" },
  { key: "admin", label: "Administration & SMC / PTA Coordination", short: "Admin & SMC / PTA" },
] as const;

export type SpipCategory = (typeof SPIP_CATEGORIES)[number]["key"];
export type SpipBudget = Partial<Record<SpipCategory, number>>;

export interface SpipEntry {
  id: string;
  kind: "income" | "expense";
  entry_date: string;
  description: string;
  payee: string;
  pv_no: string;
  receipt_ref: string;
  category: SpipCategory | "";
  amount: number;
}

export const isSpipCategory = (v: string): v is SpipCategory => SPIP_CATEGORIES.some((c) => c.key === v);
export const spipCategoryName = (key: string) => SPIP_CATEGORIES.find((c) => c.key === key)?.short ?? "";

const pesewas = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) : 0);
const cedis = (p: number) => p / 100;

export interface EnrolmentRow { stage: "KG" | "Primary" | "JHS"; boys: number; girls: number; unspecified: number; total: number }

/** Learners on the school roll by stage and gender (KG 1–2, Basic 1–6, Basic 7–9; streams included). */
export function spipEnrolment(students: { classId: string; gender?: string | undefined }[]): { rows: EnrolmentRow[]; total: EnrolmentRow & { stage: never } } {
  const row = (stage: EnrolmentRow["stage"]): EnrolmentRow => ({ stage, boys: 0, girls: 0, unspecified: 0, total: 0 });
  const rows = [row("KG"), row("Primary"), row("JHS")];
  for (const s of students) {
    const id = String(s.classId ?? "").toLowerCase();
    const r = /^kg/.test(id) ? rows[0] : /^b[1-6]/.test(id) ? rows[1] : /^b[789]/.test(id) ? rows[2] : undefined;
    if (!r) continue;
    const g = String(s.gender ?? "").trim().toLowerCase();
    if (g.startsWith("m")) r.boys++; else if (g.startsWith("f")) r.girls++; else r.unspecified++;
    r.total++;
  }
  const sum = (k: "boys" | "girls" | "unspecified" | "total") => rows.reduce((a, r) => a + r[k], 0);
  return { rows, total: { stage: "Total" as never, boys: sum("boys"), girls: sum("girls"), unspecified: sum("unspecified"), total: sum("total") } };
}

/** Expected grant for the term: learners on roll × the rate per learner. */
export const expectedGrant = (learners: number, ratePerLearner: number) => cedis(Math.max(0, learners) * Math.max(0, pesewas(ratePerLearner)));

export interface SpipLine { key: SpipCategory; label: string; short: string; budget: number; spent: number; remaining: number }

/** Grant received, payments and balance, with budget against spending for each GES line. */
export function spipSummary(entries: Pick<SpipEntry, "kind" | "category" | "amount">[], budget: SpipBudget) {
  let received = 0, spent = 0;
  const byLine = new Map<string, number>();
  for (const e of entries) {
    const p = pesewas(e.amount);
    if (e.kind === "income") received += p;
    else { spent += p; byLine.set(e.category, (byLine.get(e.category) ?? 0) + p); }
  }
  const lines: SpipLine[] = SPIP_CATEGORIES.map((c) => {
    const b = pesewas(budget[c.key] ?? 0), s = byLine.get(c.key) ?? 0;
    return { ...c, budget: cedis(b), spent: cedis(s), remaining: cedis(b - s) };
  });
  const planned = lines.reduce((a, l) => a + pesewas(l.budget), 0);
  return { received: cedis(received), spent: cedis(spent), balance: cedis(received - spent), planned: cedis(planned), lines };
}

export interface SpipEntryInput { kind: "income" | "expense"; entry_date: string; description: string; payee: string; pv_no: string; receipt_ref: string; category: string; amount: string }

/** Returns the reason an entry cannot be saved, or null when it is complete. */
export function spipEntryError(e: SpipEntryInput, today: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.entry_date)) return "Choose the date.";
  if (e.entry_date > today) return "The date cannot be in the future.";
  if (!e.description.trim()) return "Write what the money was for.";
  const amount = Number(e.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return "Enter a valid amount.";
  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) return "Use at most two decimal places.";
  if (e.kind === "expense") {
    if (!isSpipCategory(e.category)) return "Choose the SPIP spending line.";
    if (!e.pv_no.trim()) return "Enter the payment voucher (PV) number.";
  }
  return null;
}

/** Cash book in date order with the running balance after each line. */
export function spipLedger<T extends Pick<SpipEntry, "kind" | "amount" | "entry_date">>(entries: T[]): (T & { balance: number })[] {
  let run = 0;
  return [...entries].sort((a, b) => a.entry_date.localeCompare(b.entry_date)).map((e) => {
    run += e.kind === "income" ? pesewas(e.amount) : -pesewas(e.amount);
    return { ...e, balance: cedis(run) };
  });
}
