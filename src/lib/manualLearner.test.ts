import { describe, expect, it } from "vitest";
import { canAddManualLearner, manualLearner } from "./manualLearner";

describe("manual learner adding", () => {
  it("requires a non-blank name, not an admission number or birth date", () => {
    expect(canAddManualLearner("", 0)).toBe(false);
    expect(canAddManualLearner("   ", 0)).toBe(false);
    expect(canAddManualLearner("Ama Mensah", 0)).toBe(true);
    expect(manualLearner("a", " Ama Mensah ", "b4", "")).toMatchObject({ name: "Ama Mensah", admissionNo: "", scores: {} });
    expect(manualLearner("a", "Ama", "b4", "")).not.toHaveProperty("dob");
  });
  it("saves the optional admission number and birth date together with the learner", () => {
    expect(manualLearner("a", " Ama Mensah ", "b4", " 0123 ", "2018-05-14")).toMatchObject({
      id: "a", name: "Ama Mensah", classId: "b4", admissionNo: "0123", dob: "2018-05-14", scores: {},
    });
  });
  it("keeps the existing 100-learner ceiling", () => {
    expect(canAddManualLearner("Ama", 99)).toBe(true);
    expect(canAddManualLearner("Ama", 100)).toBe(false);
  });
});