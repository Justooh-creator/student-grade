export type BaseClassId =
  | "kg1"
  | "kg2"
  | "b1"
  | "b2"
  | "b3"
  | "b4"
  | "b5"
  | "b6"
  | "b7"
  | "b8"
  | "b9";

/** Class ids may carry a stream suffix — "b1a", "b1b", "b1c" — for schools running parallel classes (Basic 1A, Basic 1B, …). */
export type ClassId = BaseClassId | `${BaseClassId}a` | `${BaseClassId}b` | `${BaseClassId}c`;

export const STREAM_LETTERS = ["a", "b", "c"] as const;
export type StreamLetter = (typeof STREAM_LETTERS)[number];

const CLASS_ID_RE = /^(kg1|kg2|b[1-9])([abc])?$/;

export function parseClassId(id: string): { base: BaseClassId; stream: StreamLetter | null } | null {
  const m = CLASS_ID_RE.exec(id.trim());
  if (!m) return null;
  return { base: m[1] as BaseClassId, stream: (m[2] as StreamLetter | undefined) ?? null };
}

export function isValidClassId(id: string): boolean {
  return CLASS_ID_RE.test(id.trim());
}

export function baseClassId(id: string): BaseClassId {
  return parseClassId(id)?.base ?? "kg1";
}

export function classStream(id: string): StreamLetter | null {
  return parseClassId(id)?.stream ?? null;
}

/** All class ids for a stream setting: 11 levels × stream count, in order. */
export function allClassIds(streams = 1): ClassId[] {
  const n = Math.min(3, Math.max(1, Math.round(streams || 1)));
  return CLASS_LEVELS.flatMap((c) =>
    n === 1 ? [c.id] : STREAM_LETTERS.slice(0, n).map((s) => `${c.id}${s}` as ClassId),
  );
}

export function schoolClassIds(school: { streams?: number }): ClassId[] {
  return allClassIds(school.streams ?? 1);
}

/** e.g. "b1a" → "Basic 1A". */
export function classDisplayName(id: string): string {
  const parsed = parseClassId(id);
  const base = parsed?.base ?? "kg1";
  const name = CLASS_LEVELS.find((c) => c.id === base)?.name ?? "KG 1";
  return parsed?.stream ? `${name}${parsed.stream.toUpperCase()}` : name;
}

/** Compact picker label: "b1a" → "B1A", "kg2b" → "KG2B", "b4" → "Basic 4". */
export function classShortLabel(id: string): string {
  const parsed = parseClassId(id);
  const base = parsed?.base ?? "kg1";
  const short = base === "kg1" ? "KG1" : base === "kg2" ? "KG2" : `B${base.slice(1)}`;
  return parsed?.stream ? `${short}${parsed.stream.toUpperCase()}` : short;
}

export interface ClassLevel {
  id: ClassId;
  name: string;
  stage: "Kindergarten" | "Lower Primary" | "Upper Primary" | "Junior High";
  subjects: string[];
}

const KG_SUBJECTS = [
  "Language and Literacy",
  "Numeracy",
  "Creative Arts",
  "Our World Our People",
];

/** KG legacy learning areas kept for data: Music and Movement folds into Creative Arts; Physical Development is a separate observation. */
export const KG_LEGACY_CREATIVE = "Music and Movement";
export const KG_PHYSICAL = "Physical Development";

const LOWER_PRIMARY_SUBJECTS = [
  "English Language",
  "Mathematics",
  "Science",
  "History",
  "Religious and Moral Education",
  "Creative Arts",
  "Ghanaian Language",
  "Computing",
  "Physical Education",
  "Our World Our People",
];

const UPPER_PRIMARY_SUBJECTS = [
  "English Language",
  "Mathematics",
  "Science",
  "History",
  "Religious and Moral Education",
  "Creative Arts",
  "Ghanaian Language",
  "Computing",
  "Physical Education",
  "Our World Our People",
];

const JHS_SUBJECTS = [
  "English Language",
  "Mathematics",
  "Integrated Science",
  "Social Studies",
  "Religious and Moral Education",
  "Ghanaian Language",
  "Career Technology",
  "Computing",
  "Creative Arts and Design",
  "French",
];

export const CLASS_LEVELS: ClassLevel[] = [
  { id: "kg1", name: "KG 1", stage: "Kindergarten", subjects: KG_SUBJECTS },
  { id: "kg2", name: "KG 2", stage: "Kindergarten", subjects: KG_SUBJECTS },
  { id: "b1", name: "Basic 1", stage: "Lower Primary", subjects: LOWER_PRIMARY_SUBJECTS },
  { id: "b2", name: "Basic 2", stage: "Lower Primary", subjects: LOWER_PRIMARY_SUBJECTS },
  { id: "b3", name: "Basic 3", stage: "Lower Primary", subjects: LOWER_PRIMARY_SUBJECTS },
  { id: "b4", name: "Basic 4", stage: "Upper Primary", subjects: UPPER_PRIMARY_SUBJECTS },
  { id: "b5", name: "Basic 5", stage: "Upper Primary", subjects: UPPER_PRIMARY_SUBJECTS },
  { id: "b6", name: "Basic 6", stage: "Upper Primary", subjects: UPPER_PRIMARY_SUBJECTS },
  { id: "b7", name: "Basic 7", stage: "Junior High", subjects: JHS_SUBJECTS },
  { id: "b8", name: "Basic 8", stage: "Junior High", subjects: JHS_SUBJECTS },
  { id: "b9", name: "Basic 9", stage: "Junior High", subjects: JHS_SUBJECTS },
];

export function getClassLevel(id: ClassId): ClassLevel {
  const base = CLASS_LEVELS.find((c) => c.id === baseClassId(id)) ?? CLASS_LEVELS[0]!;
  const valid = isValidClassId(id);
  return { ...base, id: valid ? id : base.id, name: valid ? classDisplayName(id) : base.name };
}

export function nextClassName(id: ClassId): string {
  const { base, stream } = parseClassId(id) ?? { base: baseClassId(id), stream: null };
  const index = CLASS_LEVELS.findIndex((c) => c.id === base);
  if (index < 0 || index === CLASS_LEVELS.length - 1) return "Completed Basic 9";
  const next = CLASS_LEVELS[index + 1]!;
  return stream ? `${next.name}${stream.toUpperCase()}` : next.name;
}

export interface GradeBand {
  grade: number;
  min: number;
  max: number;
  remark: string;
}

/** GES basic school grading: 1 is highest, 9 is lowest. */
export const GRADE_BANDS: GradeBand[] = [
  { grade: 1, min: 80, max: 100, remark: "Excellent" },
  { grade: 2, min: 70, max: 79, remark: "Very Good" },
  { grade: 3, min: 65, max: 69, remark: "Good" },
  { grade: 4, min: 60, max: 64, remark: "Credit" },
  { grade: 5, min: 55, max: 59, remark: "Credit" },
  { grade: 6, min: 50, max: 54, remark: "Average" },
  { grade: 7, min: 45, max: 49, remark: "Pass" },
  { grade: 8, min: 40, max: 44, remark: "Weak Pass" },
  { grade: 9, min: 0, max: 39, remark: "Fail" },
];

export const SBA_MAX = 30;
export const EXAM_MAX = 70;

export type ScoreCheck = { ok: true; value: number | null } | { ok: false; message: string };

/** Validates one mark. Empty input means "not entered" (null). Rejects negatives, values above max, NaN/Infinity and non-numbers. */
export function parseScore(input: unknown, max: number): ScoreCheck {
  if (input === null || input === undefined) return { ok: true, value: null };
  const text = typeof input === "string" ? input.trim() : input;
  if (text === "") return { ok: true, value: null };
  if (typeof text === "string" && !/^-?\d+(\.\d+)?$/.test(text)) return { ok: false, message: `"${text}" is not a valid mark. Enter a number from 0 to ${max}.` };
  const n = typeof text === "number" ? text : Number(text);
  if (typeof n !== "number" || !Number.isFinite(n)) return { ok: false, message: `Invalid mark. Enter a number from 0 to ${max}.` };
  if (n < 0 || n > max) return { ok: false, message: `${n} is outside the allowed range 0–${max}.` };
  return { ok: true, value: n };
}

export function isValidTotal(total: unknown): total is number {
  return typeof total === "number" && Number.isFinite(total) && total >= 0 && total <= 100;
}

/** Grade for a final total out of 100. Throws RangeError for invalid totals instead of silently returning Grade 9. */
export function gradeFor(total: number): GradeBand {
  if (!isValidTotal(total)) throw new RangeError(`Invalid total score ${String(total)}: must be between 0 and 100.`);
  const rounded = Math.round(total);
  return GRADE_BANDS.find((b) => rounded >= b.min && rounded <= b.max)!;
}

export function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function teacherRemarkFor(average: number): string {
  if (average >= 80) return "An excellent term's work. Keep up this outstanding effort.";
  if (average >= 70) return "A very good performance. Sustain this level of commitment.";
  if (average >= 60) return "A good result. More attention to detail will lift the grades further.";
  if (average >= 50) return "An average performance. Consistent study at home is needed.";
  return "Below expectation. Serious effort and close support are required next term.";
}

export function headRemarkFor(average: number): string {
  if (average >= 80) return "Outstanding performance! You make the school proud. Keep shining.";
  if (average >= 70) return "Very good performance. Well done; aim even higher next term.";
  if (average >= 60) return "Good work. You have what it takes to reach the top. Keep pushing.";
  if (average >= 50) return "Satisfactory performance. Believe in yourself and work harder.";
  return "Below expectation. Stay focused and seek close support to improve next term.";
}

const HIGH_PRAISE_TEACHER_PRESETS = new Set([
  "excellent performance. keep it up!",
  "very good work. aim higher.",
  "good performance. can do better.",
  "excellent performance",
  "very good work",
  "outstanding performance",
]);

/** Class teacher remark: auto-filled when blank, and high-praise presets are overridden when average < 50%. */
export function effectiveTeacherRemark(remark: string | undefined, average: number, kg = false): string {
  const trimmed = remark?.trim() ?? "";
  if (kg) return trimmed;
  if (!trimmed) return teacherRemarkFor(average);
  if (average < 50 && HIGH_PRAISE_TEACHER_PRESETS.has(trimmed.toLowerCase())) {
    return teacherRemarkFor(average);
  }
  return trimmed;
}

const HIGH_PRAISE_HEAD_PRESETS = new Set([
  "outstanding performance! you make the school proud. keep shining.",
  "excellent results. your hard work is paying off. keep it up!",
  "very good performance. well done; aim even higher next term.",
  "good work. you have what it takes to reach the top. keep pushing.",
  "a commendable effort. with more focus you will excel.",
]);

/**
 * Headteacher remark: blank falls back to the performance tier, and a high-praise preset is replaced
 * when the average is below 50%. Anything the headteacher typed is always kept as written.
 */
export function effectiveHeadRemark(headRemark: string | undefined, average: number, kg = false): string {
  const trimmed = headRemark?.trim() ?? "";
  if (kg) return trimmed;
  if (!trimmed) return headRemarkFor(average);
  if (average < 50 && HIGH_PRAISE_HEAD_PRESETS.has(trimmed.toLowerCase())) return headRemarkFor(average);
  return trimmed;
}

export const CONDUCT_PRESETS = [
  "Respectful and well behaved",
  "Punctual and regular",
  "Hardworking and dedicated",
  "Obedient and cooperative",
  "Neat and organised",
  "Friendly and helpful to others",
  "Quiet but attentive",
  "Needs to improve punctuality",
  "Talkative in class",
  "Needs to be more serious",
];

export const REMARK_PRESETS = [
  "Excellent performance. Keep it up!",
  "Very good work. Aim higher.",
  "Good performance. Can do better.",
  "Satisfactory. More effort needed.",
  "Fair performance. Must work harder.",
  "Weak performance. Needs serious attention.",
  "Has improved greatly this term.",
  "Promising learner. Keep working hard.",
];

/** Internal ceiling per class or stream; never shown to users. */
export const MAX_STUDENTS_PER_CLASS = 100;

export const HEAD_REMARK_PRESETS = [
  "Outstanding performance! You make the school proud. Keep shining.",
  "Excellent results. Your hard work is paying off. Keep it up!",
  "Very good performance. Well done; aim even higher next term.",
  "Good work. You have what it takes to reach the top. Keep pushing.",
  "A commendable effort. With more focus you will excel.",
  "Satisfactory performance. Believe in yourself and work harder.",
  "You can do better. We believe in you; stay focused and determined.",
  "Keep trying. With extra support and practice you will improve.",
  "Has shown great improvement this term. Keep the momentum going.",
  "Promoted. Congratulations! Keep working hard in your new class.",
  "A disciplined and hardworking learner. Keep being a good example.",
  "Every effort counts. Do not give up; brighter results are ahead.",
];

export const INTEREST_PRESETS = [
  "Football", "Reading", "Drawing and art", "Music and singing", "Drama", "Athletics",
  "Science and experiments", "Computing / ICT", "Mathematics puzzles", "Debating",
  "Cultural dance", "Volleyball", "Handwork and crafts", "Gardening",
];

/** Basic 1–9 use the CAT structure: 4 SBA parts (raw /100 → 50%) + exam (raw /100 → 50%). KG uses performance levels only. */
export const CAT_PARTS = [
  { key: "test1", label: "Class Test 1", short: "Test 1", max: 20 },
  { key: "test2", label: "Class Test 2", short: "Test 2", max: 20 },
  { key: "project", label: "Project Work", short: "Project", max: 30 },
  { key: "group", label: "Group Work", short: "Group", max: 30 },
] as const;
export type CatPart = (typeof CAT_PARTS)[number]["key"];
export const CAT_SBA_MAX = 50;
export const CAT_EXAM_MAX = 50;
export function usesCat(id: ClassId): boolean {
  const base = baseClassId(id);
  return base !== "kg1" && base !== "kg2";
}
export function isJhs(id: ClassId): boolean {
  const base = baseClassId(id);
  return base === "b7" || base === "b8" || base === "b9";
}
export function isKg(id: ClassId): boolean {
  const base = baseClassId(id);
  return base === "kg1" || base === "kg2";
}

/** KG 1–2 authentic continuous assessment (NaCCA): teacher selects a level per learning area. No SBA/Exam formula, no numeric grade or aggregate. */
export const KG_LEVELS = [
  { level: "Gold", code: "G", descriptor: "High level of proficiency; demonstrates skills confidently and independently" },
  { level: "Silver", code: "S", descriptor: "Sufficient fundamental knowledge and skills; demonstrates expected skills with occasional support" },
  { level: "Bronze", code: "B", descriptor: "Developing foundational knowledge and skills; requires additional guidance and practice" },
] as const;
export type KgLevel = (typeof KG_LEVELS)[number];
export type KgLevelName = KgLevel["level"];
export function kgLevelByName(name: string | null | undefined): KgLevel | null {
  return KG_LEVELS.find((l) => l.level === name) ?? null;
}
