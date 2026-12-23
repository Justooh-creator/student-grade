import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CAT_PARTS, type ClassId } from "./ges";
import { closedTermLabel, isTermClosed, touchesTermRecords } from "./terms";
import { attachPhotos, changedPhotos, photoKey, vaultGetMany, vaultPutMany } from "./photoVault";
import { canAddManualLearner, manualLearner } from "./manualLearner";

const CAT_MAX = Object.fromEntries(CAT_PARTS.map((p) => [p.key, p.max])) as Record<"test1" | "test2" | "project" | "group", number>;

export interface School {
  name: string;
  address: string;
  /** Optional public school/headteacher phone printed on report cards. */
  contactPhone?: string;
  /** Optional public school email address printed on report cards. */
  contactEmail?: string;
  term: string;
  academicYear: string;
  reopeningDate: string;
  /** Date school vacates (end of term). */
  vacationDate?: string;
  /** Headteacher's choice: keep lesson reminders on during vacation (holiday classes). Missing = paused. */
  vacationReminders?: boolean;
  classTeacher: string;
  headTeacher: string;
  totalAttendance: string;
  region: string;
  district: string;
  logo: string;
  signature?: string;
  /** School stamp — photo with ink extracted, printed between the signatures. */
  stamp?: string;
  motto?: string;
  emisCode?: string;
  /** class id -> class teacher name(s) */
  classTeachers?: Record<string, string>;
  /** class id -> class teacher signature image */
  classTeacherSignatures?: Record<string, string>;
  /** class id -> cloud user ids allowed to edit that class */
  classAssignments?: Record<string, string[]>;
  /** JHS (Basic 7–9): class id -> subject -> cloud user ids allowed to enter marks for that subject */
  subjectAssignments?: Record<string, Record<string, string[]>>;
  /** Number of parallel streams per level: 1 (single), 2 (A & B), 3 (A, B & C). Missing = 1. */
  streams?: number;
  /** class id -> edited weekly timetable (missing = GES default) */
  timetables?: Record<string, import("./timetable").Timetable>;
  /** Terms left for a later one ("2026/2027 Term 1"): view only. Set by the term switch, never typed. */
  closedTerms?: string[];
}

export interface Student {
  id: string;
  name: string;
  admissionNo: string;
  gender?: string;
  /** Optional date of birth, ISO "YYYY-MM-DD". Age is calculated, never stored. */
  dob?: string;
  classId: ClassId;
  attendance: string;
  /** subject name -> { sba, exam } */
  scores: Record<string, { sba: number | null; exam: number | null; sbaRaw?: number | null; examRaw?: number | null; test1?: number | null; test2?: number | null; project?: number | null; group?: number | null; level?: string | null }>;
  conduct: string;
  interest: string;
  remark: string;
  headRemark?: string;
  photo?: string;
  parentPhone?: string;
  promotion?: "promoted" | "retained" | "tbd";
  /** Optional fees box (GH₵). Total is computed on the report card. `items` holds extra school-defined fees (PTA, class fees, exam fees, …). */
  fees?: { arrears?: string; levies?: string; nextTerm?: string; items?: { label: string; amount: string }[] };
  /** Records of every other term, keyed "<year> <term>"; the fields above always belong to the working term. */
  terms?: Record<string, Partial<Pick<Student, "scores" | "attendance" | "conduct" | "interest" | "remark" | "headRemark" | "promotion" | "fees">>>;
}

export interface AppData {
  school: School;
  students: Student[];
}

const STORAGE_KEY = "sba-report-cards-v1";

export const DEFAULT_SCHOOL: School = {
  name: "",
  address: "",
  contactPhone: "",
  contactEmail: "",
  term: "Term 1",
  academicYear: "2026/2027",
  reopeningDate: "",
  classTeacher: "",
  headTeacher: "",
  totalAttendance: "60",
  region: "",
  district: "",
  logo: "",
};

/**
 * Images never leave the device — the school cloud stores text records only.
 * Strip them before uploading; merge local copies back over remote data.
 */
export function stripSchoolImages(s: School): School {
  return { ...s, logo: "", signature: "", stamp: "", classTeacherSignatures: {} };
}

export function stripStudentImages(s: Student): Student {
  return s.photo ? { ...s, photo: "" } : s;
}

/** Remote school data carries no images — keep whatever is on this device. */
export function keepLocalSchoolImages(local: School, remote: School): School {
  const merged: School = { ...remote, logo: local.logo };
  if (local.signature) merged.signature = local.signature;
  if (local.stamp) merged.stamp = local.stamp;
  if (local.classTeacherSignatures) merged.classTeacherSignatures = local.classTeacherSignatures;
  return merged;
}

/** Remote student rows carry no photo — keep this device's copy. */
export function keepLocalStudentPhoto(local: Student | undefined, remote: Student): Student {
  return local?.photo ? { ...remote, photo: local.photo } : remote;
}

const initialData: AppData = { school: DEFAULT_SCHOOL, students: [] };

let data: AppData = initialData;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable */
  }
}

const VAULT_FILLED_KEY = "edureport-photo-vault-v1";
let restoring = false;
let restoreAgain = false;

/**
 * Passport photos also live in the device vault, apart from the school roster, so switching
 * schools or a cloud refresh can never lose them: put them back on any learner shown without one.
 */
async function restorePhotos() {
  if (typeof window === "undefined") return;
  if (restoring) { restoreAgain = true; return; }
  restoring = true;
  try {
    do {
      restoreAgain = false;
      const missing = data.students.filter((s) => !s.photo).map((s) => photoKey(s.id));
      if (!missing.length) continue;
      const found = await vaultGetMany(missing);
      const students = attachPhotos(data.students, found);
      if (students !== data.students) { data = { ...data, students }; persist(); emit(); }
    } while (restoreAgain);
  } finally { restoring = false; }
}

/** First run after this update: copy the photos already on this device into the vault. */
async function fillVaultOnce() {
  try {
    if (window.localStorage.getItem(VAULT_FILLED_KEY)) return;
    if (await vaultPutMany(changedPhotos([], data.students))) window.localStorage.setItem(VAULT_FILLED_KEY, "1");
  } catch { /* storage unavailable */ }
}

/** Fill missing fields so incomplete records never crash pages. */
export function normalizeStudent<T>(st: T): T {
  const x = (st ?? {}) as { scores?: unknown; conduct?: unknown; interest?: unknown; attendance?: unknown; remark?: unknown };
  return {
    ...x,
    scores: x.scores && typeof x.scores === "object" ? x.scores : {},
    conduct: typeof x.conduct === "string" ? x.conduct : "",
    interest: typeof x.interest === "string" ? x.interest : "",
    attendance: typeof x.attendance === "string" ? x.attendance : (x.attendance ?? ""),
    remark: typeof x.remark === "string" ? x.remark : "",
  } as T;
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppData>;
      data = {
        school: { ...DEFAULT_SCHOOL, ...(parsed.school ?? {}) },
        students: (parsed.students ?? []).map(normalizeStudent),
      };
    }
  } catch {
    /* ignore malformed data */
  }
  emit();
  void fillVaultOnce().then(restorePhotos);
}

type ChangeListener = (prev: AppData, next: AppData) => void;
const changeListeners = new Set<ChangeListener>();

/** Subscribe to local (user-made) edits — used by the cloud sync engine. */
export function onLocalChange(cb: ChangeListener) {
  changeListeners.add(cb);
  return () => { changeListeners.delete(cb); };
}

export function getData() {
  hydrate();
  return data;
}

export function updateData(updater: (current: AppData) => AppData) {
  hydrate();
  const prev = data;
  data = updater(data);
  persist();
  emit();
  if (prev.students !== data.students) void vaultPutMany(changedPhotos(prev.students, data.students));
  changeListeners.forEach((l) => l(prev, data));
}

/** Apply data coming from the cloud without echoing it back. */
export function applyRemote(updater: (current: AppData) => AppData) {
  hydrate();
  const next = updater(data);
  data = { ...next, students: (next.students ?? []).map(normalizeStudent) };
  persist();
  emit();
  void restorePhotos();
}

/** A closed term is view only: marks, remarks, attendance and report fees cannot be changed. */
function termLocked(): boolean {
  if (!isTermClosed(data.school)) return false;
  toast.info(closedTermLabel(data.school), { id: "term-closed", description: "Switch to the current term in School Details to enter records." });
  return true;
}

export function useAppData() {
  const [snapshot, setSnapshot] = useState<AppData>(data);

  useEffect(() => {
    hydrate();
    const listener = () => setSnapshot(data);
    listeners.add(listener);
    listener();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const setSchool = useCallback((patch: Partial<School>) => {
    updateData((current) => ({ ...current, school: { ...current.school, ...patch } }));
  }, []);

  const addStudent = useCallback((name: string, classId: ClassId, admissionNo: string, dob = "") => {
    if (!canAddManualLearner(name, data.students.filter((s) => s.classId === classId).length)) return;
    updateData((current) => ({
      ...current,
      students: [
        ...current.students,
        manualLearner(`${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, classId, admissionNo, dob),
      ],
    }));
  }, []);

  const updateStudent = useCallback((id: string, patch: Partial<Student>) => {
    if (touchesTermRecords(patch) && termLocked()) return;
    updateData((current) => ({
      ...current,
      students: current.students.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const removeStudent = useCallback((id: string) => {
    updateData((current) => ({
      ...current,
      students: current.students.filter((s) => s.id !== id),
    }));
  }, []);

  const setScore = useCallback(
    (id: string, subject: string, field: "sba" | "exam", value: number | null) => {
      if (termLocked()) return;
      updateData((current) => ({
        ...current,
        students: current.students.map((s) =>
          s.id === id
            ? {
                ...s,
                scores: {
                  ...s.scores,
                  [subject]: {
                    sba: s.scores[subject]?.sba ?? null,
                    exam: s.scores[subject]?.exam ?? null,
                    [field]: value,
                  },
                },
              }
            : s,
        ),
      }));
    },
    [],
  );

  /** Teacher enters raw marks out of 100; SBA is scaled to 30% and exam to 70%. */
  const setRawScore = useCallback(
    (id: string, subject: string, field: "sba" | "exam", raw: number | null) => {
      const pct = field === "sba" ? 0.3 : 0.7;
      const scaled = raw === null ? null : Math.round(raw * pct * 10) / 10;
      if (termLocked()) return;
      updateData((current) => ({
        ...current,
        students: current.students.map((s) => {
          if (s.id !== id) return s;
          const prev = s.scores[subject] ?? { sba: null, exam: null };
          return {
            ...s,
            scores: { ...s.scores, [subject]: { ...prev, [field]: scaled, [`${field}Raw`]: raw } },
          };
        }),
      }));
    },
    [],
  );

  /** Basic 1–9: Test1/Test2/Project/Group raw → SBA 50%; exam raw /100 → 50%. */
  const setCatScore = useCallback(
    (id: string, subject: string, field: "test1" | "test2" | "project" | "group" | "examRaw", value: number | null) => {
      if (termLocked()) return;
      updateData((current) => ({
        ...current,
        students: current.students.map((s) => {
          if (s.id !== id) return s;
          const max = field === "examRaw" ? 100 : CAT_MAX[field];
          if (value !== null && !(Number.isFinite(value) && value >= 0 && value <= max)) return s;
          const e = { ...(s.scores[subject] ?? { sba: null, exam: null }), [field]: value };
          const parts = [e.test1, e.test2, e.project, e.group];
          const any = parts.some((v) => v !== null && v !== undefined);
          const raw = parts.reduce<number>((a, v) => a + (v ?? 0), 0);
          e.sbaRaw = any ? raw : null;
          e.sba = any ? Math.round(raw * 0.5 * 10) / 10 : null;
          e.exam = e.examRaw === null || e.examRaw === undefined ? null : Math.round(e.examRaw * 0.5 * 10) / 10;
          return { ...s, scores: { ...s.scores, [subject]: e } };
        }),
      }));
    },
    [],
  );

  /** KG 1–2: teacher selects Gold / Silver / Bronze per learning area. Existing marks are kept untouched. */
  const setKgLevel = useCallback((id: string, subject: string, level: string | null) => {
    if (termLocked()) return;
    updateData((current) => ({
      ...current,
      students: current.students.map((s) => {
        if (s.id !== id) return s;
        const prev = s.scores[subject] ?? { sba: null, exam: null };
        return { ...s, scores: { ...s.scores, [subject]: { ...prev, level } } };
      }),
    }));
  }, []);

  /** KG checklist: set several milestone ratings for one learner in a single save. */
  const setKgLevels = useCallback((id: string, levels: Record<string, string | null>) => {
    if (termLocked()) return;
    updateData((current) => ({
      ...current,
      students: current.students.map((s) => {
        if (s.id !== id) return s;
        const scores = { ...s.scores };
        for (const [key, level] of Object.entries(levels)) scores[key] = { ...(scores[key] ?? { sba: null, exam: null }), level };
        return { ...s, scores };
      }),
    }));
  }, []);

  const importStudents = useCallback((incoming: Student[]) => {
    updateData((current) => {
      const map = new Map(current.students.map((s) => [s.id, s]));
      incoming.forEach((s) => map.set(s.id, { ...map.get(s.id), ...s }));
      return { ...current, students: [...map.values()] };
    });
  }, []);

  return {
    importStudents,
    school: snapshot.school,
    students: snapshot.students,
    setSchool,
    addStudent,
    updateStudent,
    removeStudent,
    setScore,
    setRawScore,
    setCatScore,
    setKgLevel,
    setKgLevels,
  };
}
