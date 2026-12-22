import { describe, expect, it } from "vitest";
import type { AppData, Student } from "./store";
import { buildBackup, backupFileName, mergeRestore, parseBackup } from "./backup";
import { hasTermWork, isTermClosed, rolledFees, studentForTerm, swapStudentTerm, switchTermLocal, termOrder, termPesewas } from "./terms";

const T1 = "2026/2027 Term 1", T2 = "2026/2027 Term 2";
const ama = {
  id: "s1", name: "Ama Mensah", admissionNo: "A1", gender: "Female", dob: "2015-03-02", classId: "b4", parentPhone: "0240000000",
  attendance: "58", conduct: "Respectful", interest: "Reading", remark: "Good work", headRemark: "Keep it up", promotion: "promoted",
  scores: { Mathematics: { sba: 40, exam: 45, test1: 18, examRaw: 90 } },
  fees: { arrears: "50", levies: "GH₵ 1,20.50", nextTerm: "300", items: [{ label: "PTA", amount: "30" }] },
} as unknown as Student;
const school = { name: "Test School", term: "Term 1", academicYear: "2026/2027" } as AppData["school"];
const data = (): AppData => ({ school, students: [ama, { id: "s2", name: "Kofi", admissionNo: "A2", classId: "b4", scores: {}, attendance: "", conduct: "", interest: "", remark: "" } as Student] });

describe("term rollover", () => {
  it("opens fresh forms in Term 2 while the learner's identity carries forward", () => {
    const next = switchTermLocal(data(), "Term 2", "2026/2027");
    const s = next.students[0]!;
    expect(next.school.term).toBe("Term 2");
    expect({ name: s.name, admissionNo: s.admissionNo, gender: s.gender, dob: s.dob, classId: s.classId, parentPhone: s.parentPhone })
      .toEqual({ name: "Ama Mensah", admissionNo: "A1", gender: "Female", dob: "2015-03-02", classId: "b4", parentPhone: "0240000000" });
    expect(s.scores).toBeUndefined();
    expect(s.attendance).toBeUndefined();
    expect(s.remark).toBeUndefined();
    expect(s.headRemark).toBeUndefined();
    expect(s.promotion).toBeUndefined();
  });
  it("keeps Term 1 exactly as saved and shows it again on switching back", () => {
    const t2 = switchTermLocal(data(), "Term 2", "2026/2027");
    expect(t2.students[0]!.terms?.[T1]?.scores).toEqual(ama.scores);
    const edited: AppData = { ...t2, students: t2.students.map((s) => (s.id === "s1" ? { ...s, scores: { Mathematics: { sba: 30, exam: 20 } }, remark: "Term 2 remark" } : s)) };
    const back = switchTermLocal(edited, "Term 1", "2026/2027");
    const s = back.students[0]!;
    expect(s.scores).toEqual(ama.scores);
    expect(s.attendance).toBe("58");
    expect(s.remark).toBe("Good work");
    expect(s.fees).toEqual(ama.fees);
    expect(s.terms?.[T2]?.remark).toBe("Term 2 remark");
    expect(s.terms?.[T1]).toBeUndefined();
    const again = switchTermLocal(back, "Term 2", "2026/2027");
    expect(again.students[0]!.scores).toEqual({ Mathematics: { sba: 30, exam: 20 } });
  });
  it("carries fees owed into Term 2 arrears and turns the next-term fee into levies", () => {
    const s = switchTermLocal(data(), "Term 2", "2026/2027").students[0]!;
    expect(s.fees).toEqual({ arrears: "200.50", levies: "300" });
    expect(switchTermLocal(data(), "Term 2", "2026/2027").students[1]!.fees).toBeUndefined();
  });
  it("reads amounts in pesewas without rounding surprises", () => {
    expect(termPesewas("GH₵ 1,250.5")).toBe(125050);
    expect(termPesewas("12.345")).toBe(1234);
    expect(termPesewas("")).toBe(0);
    expect(termPesewas("none")).toBe(0);
    expect(rolledFees({ arrears: "", levies: "" })).toBeNull();
    expect(rolledFees({ nextTerm: " 150 " })).toEqual({ levies: "150" });
  });
  it("closes a term once a later one starts and keeps it view only when switched back", () => {
    const t2 = switchTermLocal(data(), "Term 2", "2026/2027");
    expect(isTermClosed(t2.school)).toBe(false);
    expect(t2.school.closedTerms).toEqual([T1]);
    const worked: AppData = { ...t2, students: t2.students.map((s) => ({ ...s, attendance: "40" })) };
    const back = switchTermLocal(worked, "Term 1", "2026/2027");
    expect(isTermClosed(back.school)).toBe(true);
  });
  it("re-opens Term 1 when Term 2 was opened by mistake and nothing was entered", () => {
    const back = switchTermLocal(switchTermLocal(data(), "Term 2", "2026/2027"), "Term 1", "2026/2027");
    expect(isTermClosed(back.school)).toBe(false);
    expect(back.students[0]!.scores).toEqual(ama.scores);
    expect(back.students[0]!.terms).toBeUndefined();
  });
  it("orders terms across academic years", () => {
    expect(termOrder("2027/2028 Term 1")).toBeGreaterThan(termOrder("2026/2027 Term 3"));
    const y2 = switchTermLocal(switchTermLocal(data(), "Term 3", "2026/2027"), "Term 1", "2027/2028");
    expect(y2.school.closedTerms).toEqual([T1, "2026/2027 Term 3"]);
  });
  it("counts marks and remarks as work but not carried fees", () => {
    expect(hasTermWork({ fees: { arrears: "20.00" } })).toBe(false);
    expect(hasTermWork({ scores: { English: { sba: null, exam: null } } })).toBe(false);
    expect(hasTermWork({ scores: { English: { sba: null, test1: 0 } } })).toBe(true);
    expect(hasTermWork({ remark: "Good" })).toBe(true);
  });
  it("does not change anything when the same term is chosen", () => {
    const d = data();
    expect(switchTermLocal(d, "Term 1", "2026/2027")).toBe(d);
  });
  it("swaps one learner the same way the database does", () => {
    const out = swapStudentTerm({ id: "x", name: "N", classId: "b1", scores: { A: { sba: 1 } }, headRemark: null, terms: { [T2]: { remark: "r2" }, other: 5 } }, T1, T2, true, false);
    expect(out).toEqual({ id: "x", name: "N", classId: "b1", remark: "r2", terms: { other: 5, [T1]: { scores: { A: { sba: 1 } }, headRemark: null } } });
  });
});

describe("term and year backups", () => {
  const twoTerms = () => {
    const t2 = switchTermLocal(data(), "Term 2", "2026/2027");
    return { ...t2, students: t2.students.map((s) => (s.id === "s1" ? { ...s, remark: "Term 2 remark", attendance: "33" } : s)) } as AppData;
  };
  it("names the file by school, academic year and term", () => {
    expect(backupFileName("Dabala Junction D/A Basic Sch.", { year: "2026/2027", term: "Term 1" }, "2026/2027")).toBe("edureport-backup-dabala-junction-d-a-basic-sch-2026-2027-term-1.json");
    expect(backupFileName("", null, "2026/2027")).toBe("edureport-backup-school-2026-2027-full.json");
  });
  it("exports only the chosen term's records beside the learner list", () => {
    const b = buildBackup(twoTerms(), new Date(), null, { year: "2026/2027", term: "Term 1" });
    const s = b.data.students[0]!;
    expect(b.termKey).toBe(T1);
    expect(s.remark).toBe("Good work");
    expect(s.scores).toEqual(ama.scores);
    expect(s.terms).toBeUndefined();
    expect(JSON.stringify(b)).not.toContain("Term 2 remark");
    expect(studentForTerm(twoTerms().students[0]!, "2026/2027 Term 3", T2).scores).toEqual({});
  });
  it("keeps every term in the full master backup", () => {
    const text = JSON.stringify(buildBackup(twoTerms()));
    expect(text).toContain("Term 2 remark");
    expect(text).toContain("Good work");
    expect(parseBackup(text).termKey).toBeNull();
  });
  it("restores a Term 1 backup into Term 1 only, leaving Term 2 work and newer learners alone", () => {
    const current = twoTerms();
    const file = parseBackup(JSON.stringify(buildBackup(data(), new Date(), null, { year: "2026/2027", term: "Term 1" })));
    const damaged: AppData = { ...current, students: [...current.students.map((s) => (s.id === "s1" ? { ...s, terms: {} } : s)), { ...ama, id: "new", name: "New Pupil" }] };
    const restored = mergeRestore(damaged, file);
    const s = restored.students.find((x) => x.id === "s1")!;
    expect(s.remark).toBe("Term 2 remark");
    expect(s.attendance).toBe("33");
    expect(s.terms?.[T1]?.scores).toEqual(ama.scores);
    expect(restored.school.term).toBe("Term 2");
    expect(restored.students.some((x) => x.id === "new")).toBe(true);
  });
});
