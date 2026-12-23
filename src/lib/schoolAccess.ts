/**
 * Who may change School Details.
 *
 * School-wide text and choices belong to the headteacher once a school is connected; class teachers
 * see them read-only ("Managed by Headteacher"). Pictures (logo, stamp, signatures) stay on each
 * device and are never locked. The same list is enforced by public.sync_school_changes.
 */
export const HEAD_ONLY_SCHOOL_KEYS = [
  "name", "address", "contactPhone", "contactEmail", "motto", "emisCode", "streams", "region", "district",
  "term", "academicYear", "headTeacher", "vacationDate", "reopeningDate", "totalAttendance",
  "closedTerms", "classAssignments", "subjectAssignments", "vacationReminders",
] as const;

export function canEditSchoolDetails(cloud: { schoolId?: string | undefined; role?: string | undefined; status: string }): boolean {
  if (cloud.schoolId) return cloud.role === "headteacher";
  // Still checking which school this account belongs to: stay locked until the answer arrives.
  return cloud.status !== "loading";
}
