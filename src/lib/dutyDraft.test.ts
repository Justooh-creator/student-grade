import { describe, expect, it } from "vitest";
import { buildDutyDraft, parseDutyDraft } from "./dutyDraft";

const entry = { day: "", duty: "Teacher on Duty", time: "", location: "", teacherId: "t1", teacherName: "Ama" };

describe("duty roster draft", () => {
  it("is saved and reopened exactly as the headteacher left it", () => {
    const draft = buildDutyDraft("2027-01-11", ["2027-01-11", "2027-01-18"], { "2027-01-11": [entry], "2027-01-18": [] }, "Report by 7:00am");
    expect(parseDutyDraft(JSON.parse(JSON.stringify(draft)))).toEqual(draft);
  });
  it("treats an empty or damaged draft as no draft", () => {
    expect(parseDutyDraft(null)).toBeNull();
    expect(parseDutyDraft({})).toBeNull();
    expect(parseDutyDraft({ weeks: ["not-a-date"] })).toBeNull();
  });
});
