import type { AppData } from "@/lib/store";
import { restoreStudentTerm, schoolTermKey, studentForTerm, termKey } from "@/lib/terms";
import { keepLocalSchoolImages, keepLocalStudentPhoto, stripSchoolImages, stripStudentImages } from "@/lib/store";

export const BACKUP_FORMAT = "edureport-backup";
export const BACKUP_VERSION = 3;

/** One term of one academic year, or everything when omitted. */
export interface BackupScope { year: string; term: string }

export function backupFileName(schoolName: string, scope: BackupScope | null, year: string): string {
  const safe = (schoolName || "school").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "school";
  const y = (scope?.year ?? year).replace("/", "-");
  return `edureport-backup-${safe}-${y}-${scope ? scope.term.replace(" ", "-").toLowerCase() : "full"}.json`;
}

/**
 * Backups are plain JSON text records — photos, logos, signatures and stamps are never included.
 * With a scope, only that term's marks, remarks, attendance and fees are exported beside the learner list.
 */
export function buildBackup(data: AppData, now = new Date(), schoolId: string | null = null, scope: BackupScope | null = null) {
  const working = schoolTermKey(data.school);
  const key = scope ? termKey(scope.year, scope.term) : null;
  const school = stripSchoolImages(data.school);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: now.toISOString(),
    schoolId,
    termKey: key,
    data: {
      school: scope ? { ...school, term: scope.term, academicYear: scope.year } : school,
      students: data.students.map((s) => stripStudentImages(key ? studentForTerm(s, key, working) : s)),
    },
  };
}

export type ParsedBackup = AppData & { schoolId: string | null; termKey: string | null };

/** Validate a backup file's text; returns the records or throws a readable error. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error("This file is not a valid EduReport backup."); }
  const b = raw as { format?: string; version?: number; schoolId?: string | null; termKey?: string | null; data?: Partial<AppData> };
  if (!b || b.format !== BACKUP_FORMAT || !b.data) throw new Error("This file is not an EduReport backup.");
  if ((b.version ?? 0) > BACKUP_VERSION) throw new Error("This backup was made by a newer version of EduReport.");
  const { school, students } = b.data;
  if (!school || typeof school !== "object" || !Array.isArray(students)) throw new Error("The backup file is incomplete.");
  if (students.some((s) => !s || typeof s.id !== "string" || typeof s.name !== "string")) throw new Error("Some learner records in the backup are damaged.");
  return { school, students, schoolId: typeof b.schoolId === "string" ? b.schoolId : null, termKey: typeof b.termKey === "string" && b.termKey ? b.termKey : null } as ParsedBackup;
}

/** Refuse restoring another school's backup into this school. */
export function assertSameSchool(backupSchoolId: string | null, currentSchoolId: string | null) {
  if (backupSchoolId && currentSchoolId && backupSchoolId !== currentSchoolId) {
    throw new Error("This backup belongs to a different school and cannot be restored here.");
  }
}

/**
 * Restore text records while keeping images already saved on this device. A one-term backup goes back
 * into that term only: other terms, the working term's school details and learners added since stay as they are.
 */
export function mergeRestore(current: AppData, backup: AppData & { termKey?: string | null }): AppData {
  const byId = new Map(current.students.map((s) => [s.id, s]));
  if (backup.termKey) {
    const key = backup.termKey;
    const working = schoolTermKey(current.school);
    const inBackup = new Set(backup.students.map((s) => s.id));
    return {
      ...current,
      students: [
        ...backup.students.map((s) => keepLocalStudentPhoto(byId.get(s.id), restoreStudentTerm(byId.get(s.id), stripStudentImages(s), key, working))),
        ...current.students.filter((s) => !inBackup.has(s.id)),
      ],
    };
  }
  return {
    ...current,
    school: keepLocalSchoolImages(current.school, stripSchoolImages(backup.school)),
    students: backup.students.map((s) => keepLocalStudentPhoto(byId.get(s.id), stripStudentImages(s))),
  };
}
