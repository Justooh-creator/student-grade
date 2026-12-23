import { describe, expect, it } from "vitest";
import { canEditSchoolDetails, HEAD_ONLY_SCHOOL_KEYS } from "./schoolAccess";
import { forgetSchoolOnDevice, readSchoolQueue, recordSchoolChange, schoolQueueKey, SCHOOL_IMAGE_KEYS } from "./schoolSync";
import { queueKey, readMembership, writeMembership, type KeyValueStore } from "./syncQueue";
import { DEFAULT_SCHOOL } from "./store";

const memStore = (): KeyValueStore & { keys: () => string[] } => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), keys: () => [...m.keys()] };
};

describe("School Details are managed by the headteacher", () => {
  it("locks school-wide fields for a teacher connected to a school", () => {
    expect(canEditSchoolDetails({ schoolId: "s1", role: "teacher", status: "synced" })).toBe(false);
    expect(canEditSchoolDetails({ schoolId: "s1", role: "teacher", status: "offline" })).toBe(false);
  });
  it("lets the headteacher and a user with no school edit", () => {
    expect(canEditSchoolDetails({ schoolId: "s1", role: "headteacher", status: "synced" })).toBe(true);
    expect(canEditSchoolDetails({ status: "no-school" })).toBe(true);
  });
  it("stays locked while the school is still being checked", () => {
    expect(canEditSchoolDetails({ status: "loading" })).toBe(false);
  });
  it("covers every school-wide field and never the device pictures", () => {
    for (const k of ["name", "address", "contactPhone", "contactEmail", "motto", "emisCode", "streams", "region", "district", "term", "academicYear", "headTeacher", "vacationDate", "reopeningDate", "totalAttendance", "vacationReminders"]) {
      expect(HEAD_ONLY_SCHOOL_KEYS).toContain(k);
    }
    for (const k of SCHOOL_IMAGE_KEYS) expect(HEAD_ONLY_SCHOOL_KEYS).not.toContain(k);
  });
});

describe("a removed teacher's device forgets the school", () => {
  it("clears unsent changes and the remembered school for that school only", () => {
    const store = memStore();
    writeMembership("u1", { schoolId: "s1", schoolName: "Old School", role: "teacher" }, store);
    recordSchoolChange(schoolQueueKey("u1", "s1"), DEFAULT_SCHOOL, { ...DEFAULT_SCHOOL, classTeachers: { b4: "Ama" } }, store);
    store.setItem(queueKey("u1", "s1"), JSON.stringify({ seq: 1, students: {} }));
    store.setItem(queueKey("u1", "s2"), "other-school");
    forgetSchoolOnDevice("u1", "s1", store);
    expect(readMembership("u1", store)).toBeNull();
    expect(Object.keys(readSchoolQueue(schoolQueueKey("u1", "s1"), store).ops)).toHaveLength(0);
    expect(store.keys()).toEqual([queueKey("u1", "s2")]);
  });
});
