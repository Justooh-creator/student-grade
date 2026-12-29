import { describe, expect, it } from "vitest";
import { learnerOptionLabel } from "./learnerOption";

describe("SBA learner list line", () => {
  it("shows roll number, name, admission number and position", () => {
    expect(learnerOptionLabel({ roll: 1, name: "Aforkpa Gabriel", admissionNo: "1260", ranked: true, position: 4 })).toBe("1. Aforkpa Gabriel (1260) — 4th");
  });
  it("shows a dash for a learner with no marks yet", () => {
    expect(learnerOptionLabel({ roll: 2, name: "Ama Mensah", admissionNo: "1261", ranked: true, position: null })).toBe("2. Ama Mensah (1261) — —");
  });
  it("keeps KG lines unchanged", () => {
    expect(learnerOptionLabel({ roll: 3, name: "Kofi Adu", admissionNo: "77", ranked: false, position: 1 })).toBe("3. Kofi Adu (77)");
  });
});
