import { getClassLevel, isJhs, schoolClassIds } from "@/lib/ges";

/** Plans, prices, pay buttons and the gift/activation code box are for headteachers and the developer; a class teacher in a school only sees the licence status. */
export function canSeePayments(schoolId: string | undefined, role: string | undefined, developer = false): boolean {
  return !schoolId || role === "headteacher" || developer;
}

export interface StaffMember { user_id: string; name: string; role: string }
export interface StaffDuty { user_id: string; name: string; role: string; classes: string[]; subjects: { className: string; subjects: string[] }[] }

interface DutySchool {
  streams?: number;
  classTeachers?: Record<string, string>;
  classAssignments?: Record<string, string[]>;
  subjectAssignments?: Record<string, Record<string, string[]>>;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Each staff member with the classes and Basic 7–9 subjects the headteacher assigned to them. Headteachers first, then A–Z. */
export function staffDuties(school: DutySchool, members: readonly StaffMember[]): StaffDuty[] {
  const levels = schoolClassIds(school).map(getClassLevel);
  return members
    .map((m) => {
      const classes: string[] = [];
      const subjects: StaffDuty["subjects"] = [];
      for (const c of levels) {
        const named = school.classTeachers?.[c.id];
        const assigned = (school.classAssignments?.[c.id] ?? []).includes(m.user_id);
        if (assigned || (named && m.name && same(named, m.name))) classes.push(c.name);
        if (!isJhs(c.id)) continue;
        const map = school.subjectAssignments?.[c.id] ?? {};
        const mine = c.subjects.filter((s) => (map[s] ?? []).includes(m.user_id));
        if (mine.length) subjects.push({ className: c.name, subjects: mine });
      }
      return { user_id: m.user_id, name: m.name, role: m.role, classes, subjects };
    })
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "headteacher" ? -1 : 1));
}
