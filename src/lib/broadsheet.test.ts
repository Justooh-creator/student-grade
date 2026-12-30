import { describe, expect, it } from "vitest";
import { buildBroadsheet } from "./broadsheet";
import type { Student } from "./store";
const base = (id: string, classId: Student["classId"], scores: Student["scores"]): Student => ({ id, classId, name: id, admissionNo: "", scores, attendance: "", conduct: "", interest: "", remark: "" });
describe("class broadsheets", () => {
  it("retains raw marks and 50/50 scaled totals and grades", () => {
    const [r] = buildBroadsheet([base("a", "b4", { Mathematics: { sbaRaw: 80, sba: 40, examRaw: 90, exam: 45 } })], "b4");
    expect(r?.result.subjects.find((s) => s.subject === "Mathematics")).toMatchObject({ sbaRaw: 80, sba: 40, examRaw: 90, exam: 45, total: 85, grade: 1 });
  });
  it("ranks only within the selected stream with tied positions", () => {
    const rows = buildBroadsheet([base("a", "b4a", { Mathematics: { sba: 40, exam: 40 } }), base("b", "b4a", { Mathematics: { sba: 40, exam: 40 } }), base("other", "b4b", { Mathematics: { sba: 50, exam: 50 } })], "b4a");
    expect(rows.map((r) => [r.student.id, r.position])).toEqual([["a", 1], ["b", 1]]);
  });
  it("KG displays performance levels without numeric grade or position", () => {
    const [r] = buildBroadsheet([base("a", "kg1", { Numeracy: { sba: 20, exam: 70, level: "Gold" } })], "kg1");
    expect(r?.position).toBeNull();
    expect(r?.result.subjects.find((s) => s.subject === "Numeracy")).toMatchObject({ level: "Gold", total: null, grade: null });
  });
});import { subjectSummary } from "./broadsheet";
import { broadsheetRows } from "./broadsheetExcel";
describe("subject top performers", () => {
  const rows = buildBroadsheet([
    base("Ama", "b4", { Mathematics: { sba: 45, exam: 45 } }),
    base("Kofi", "b4", { Mathematics: { sba: 45, exam: 45 } }),
    base("Esi", "b4", { Mathematics: { sba: 30, exam: 30 } }),
    base("Yaw", "b4", {}),
  ], "b4");
  it("names every learner tied on the highest total and averages only graded learners", () => {
    expect(subjectSummary(rows, "Mathematics")).toEqual({ subject: "Mathematics", highest: 90, top: ["Ama", "Kofi"], average: 80, graded: 3 });
  });
  it("shows no top learner when nobody is graded", () => {
    expect(subjectSummary(rows, "Science")).toMatchObject({ highest: null, top: [], average: null, graded: 0 });
  });
  it("Excel sheet lists every learner and the subject summary", () => {
    const { data } = broadsheetRows(rows, "b4", { name: "Test School", academicYear: "2026/2027", term: "Term 1" });
    const text = data.flat().map((c) => c?.value).filter((v) => v != null);
    expect(text).toEqual(expect.arrayContaining(["Ama", "Kofi", "Esi", "Yaw", "Subject summary · Top performers", "Ama, Kofi"]));
  });
});

import { overallRankList } from "./broadsheet";
describe("overall class rank", () => {
  const rows = buildBroadsheet([
    base("Yaw", "b4", {}),
    base("Esi", "b4", { Mathematics: { sba: 30, exam: 30 }, Science: { sba: 20, exam: 20 } }),
    base("Ama", "b4", { Mathematics: { sba: 45, exam: 45 }, Science: { sba: 40, exam: 40 } }),
    base("Kofi", "b4", { Mathematics: { sba: 40, exam: 40 }, Science: { sba: 45, exam: 45 } }),
    base("Abu", "b4", { Mathematics: { sba: 50, exam: 45 } }),
  ], "b4");
  const list = overallRankList(rows);
  it("orders learners 1st to last on total marks across all subjects, with ties sharing a position", () => {
    expect(list.map((r) => [r.student.name, r.position, r.totalMarks])).toEqual([
      ["Ama", 1, 170], ["Kofi", 1, 170], ["Esi", 3, 100], ["Abu", 4, 95], ["Yaw", null, null],
    ]);
  });
  it("shows the number of marked subjects and the grade of the overall average", () => {
    expect(list.map((r) => [r.student.name, r.subjects, r.grade])).toEqual([
      ["Ama", 2, 1], ["Kofi", 2, 1], ["Esi", 2, 6], ["Abu", 1, 1], ["Yaw", 0, null],
    ]);
  });
  it("lists each learner's total for every subject and leaves unmarked subjects out", () => {
    expect(list.map((r) => [r.student.name, r.subjectTotals])).toEqual([
      ["Ama", { Mathematics: 90, Science: 80 }], ["Kofi", { Mathematics: 80, Science: 90 }],
      ["Esi", { Mathematics: 60, Science: 40 }], ["Abu", { Mathematics: 95 }], ["Yaw", {}],
    ]);
  });
});
