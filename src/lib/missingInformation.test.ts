import { describe, expect, it } from "vitest";
import { compareNames, safeText } from "./safeText";
import { registerOrder, sortLearnersBoysFirst } from "./register";
import { appendLearnerImport, planLearnerImport, type LearnerImportRow } from "./studentImport";
import { archiveFilename } from "./archiveFilename";
import { nextAcademicYear } from "./promotion";
import { buildRosterText, type DutyEntry } from "./dutyRoster";
import { ptaWhatsAppLink, type PtaMeeting } from "./whatsapp";
import { DEFAULT_SCHOOL, type Student } from "./store";

const invalidText = [null, undefined, 0, false, {}, []];
const learner: Student = { id: "4156", name: "Kofi", admissionNo: "4156", classId: "b4", scores: { Mathematics: { sba: 40, exam: 45 } }, attendance: "", conduct: "", interest: "", remark: "", parentPhone: "0241234567" };

describe("missing-information crash regressions", () => {
  it.each(invalidText)("narrows invalid text %j without coercing it", (value) => {
    expect(safeText(value)).toBe("");
    expect(safeText(" Kofi ")).toBe(" Kofi ");
  });

  it("keeps boys-first grouping and marks when cached names or genders are missing", () => {
    const rows = [{ id: "girl", name: "Ama", gender: "Female" }, { id: "boy", name: " Kofi ", gender: "Male" }, { id: "blank-boy", name: null, gender: "Male" }, { id: "unknown", gender: null }];
    expect(sortLearnersBoysFirst(rows).map((s) => s.id)).toEqual(["blank-boy", "boy", "girl", "unknown"]);
    expect(registerOrder(rows).map((s) => s?.id ?? "gap")).toEqual(["blank-boy", "boy", "gap", "gap", "gap", "girl", "unknown"]);
    expect(rows[1]?.name).toBe(" Kofi ");
  });

  it("sorts attendance and fee names safely without dropping any learner", () => {
    const rows = [{ id: "z", name: "Yaw" }, { id: "null", name: null }, { id: "missing" }, { id: "number", name: 42 }, { id: "a", name: "Ama" }];
    expect([...rows].sort(compareNames).map((s) => s.id)).toEqual(["null", "missing", "number", "a", "z"]);
  });

  it.each([null, undefined, "", " \t ", 42])("skips an incomplete import name %j while preserving existing scores", (name) => {
    const invalid = { row: 1, name, admissionNo: null, gender: null } as unknown as LearnerImportRow;
    const valid: LearnerImportRow = { row: 2, name: " Ama   Mensah ", admissionNo: "002", gender: "Female" };
    const damagedCache = { ...learner, name: null } as unknown as Student;
    const plan = planLearnerImport([invalid, valid], [damagedCache], "b4");
    expect(plan.accepted).toHaveLength(1);
    expect(plan.skipped).toHaveLength(1);
    const imported = appendLearnerImport([damagedCache], [invalid, valid], "b4", true);
    expect(imported).toHaveLength(2);
    expect(imported[0]?.scores["Mathematics"]).toEqual({ sba: 40, exam: 45 });
    expect(imported[1]?.name).toBe("Ama Mensah");
  });

  it("handles missing duty labels and filters unnamed draft entries safely", () => {
    const entry: DutyEntry = { day: "", duty: "Teacher on Duty", time: "", location: "", teacherId: "teacher-1", teacherName: "Kofi" };
    const missing = { ...entry, duty: null } as unknown as DutyEntry;
    const roster = { week_start: "2026-12-07", notes: "", entries: [entry] };
    expect(buildRosterText({ ...roster, entries: [missing] })).toBe(buildRosterText(roster));
    const draft = [entry, { ...entry, teacherName: null }, { ...entry, teacherName: undefined }];
    expect(draft.filter((e) => safeText(e.teacherName).trim()).map((e) => e.teacherId)).toEqual(["teacher-1"]);
  });

  it("exports archives with missing year and term without inventing school dates", () => {
    expect(archiveFilename(null, undefined)).toBe("EduReport-Archive-Unknown-year-Unknown-term.json");
    expect(archiveFilename("2026/2027", "Term 1")).toBe("EduReport-Archive-2026-2027-Term1.json");
    expect(nextAcademicYear(null)).toBe("");
    expect(nextAcademicYear("2026/2027")).toBe("2027/2028");
  });

  it.each(invalidText)("creates the same PTA sharing link for a missing agenda %j as a blank agenda", (agenda) => {
    const meeting: PtaMeeting = { title: "PTA", date: "", time: "", venue: "", agenda: "" };
    const link = ptaWhatsAppLink(learner, DEFAULT_SCHOOL, meeting);
    expect(link).not.toBeNull();
    expect(ptaWhatsAppLink(learner, DEFAULT_SCHOOL, { ...meeting, agenda } as unknown as PtaMeeting)).toBe(link);
  });
});