import { describe, expect, it } from "vitest";
import { canSeePayments, staffDuties } from "./staffList";

describe("payment privacy", () => {
  it("hides plans and gift codes from class teachers in a school", () => {
    expect(canSeePayments("s1", "teacher")).toBe(false);
    expect(canSeePayments("s1", undefined)).toBe(false);
  });
  it("keeps them for headteachers, the developer and accounts with no school yet", () => {
    expect(canSeePayments("s1", "headteacher")).toBe(true);
    expect(canSeePayments("s1", "teacher", true)).toBe(true);
    expect(canSeePayments(undefined, undefined)).toBe(true);
  });
});

describe("colleague list", () => {
  const members = [
    { user_id: "t2", name: "Mensah Ama", role: "teacher" },
    { user_id: "h1", name: "Kpodo Enormous", role: "headteacher" },
    { user_id: "t1", name: "Adator Francisca", role: "teacher" },
  ];
  const school = {
    streams: 1,
    classTeachers: { b4: "mensah ama " },
    classAssignments: { b1: ["t1"], b4: ["t2"] },
    subjectAssignments: { b7: { Mathematics: ["t1"], "Integrated Science": ["t1", "t2"] }, b8: { Mathematics: ["t1"] } },
  };
  const list = staffDuties(school, members);
  it("lists the headteacher first, then teachers A–Z", () => {
    expect(list.map((s) => s.user_id)).toEqual(["h1", "t1", "t2"]);
  });
  it("shows each teacher's classes without repeating one", () => {
    expect(list[1]?.classes).toEqual(["Basic 1"]);
    expect(list[2]?.classes).toEqual(["Basic 4"]);
    expect(list[0]?.classes).toEqual([]);
  });
  it("shows Basic 7–9 subjects per class", () => {
    expect(list[1]?.subjects).toEqual([
      { className: "Basic 7", subjects: ["Mathematics", "Integrated Science"] },
      { className: "Basic 8", subjects: ["Mathematics"] },
    ]);
    expect(list[2]?.subjects).toEqual([{ className: "Basic 7", subjects: ["Integrated Science"] }]);
  });
});
