import { describe, expect, it } from "vitest";
import { pairReports, readReportLayout } from "./reportPages";

describe("two reports per A4", () => {
  it("keeps class order and puts exactly two learners on each full sheet", () => {
    expect(pairReports(["Ama", "Kofi", "Yaw", "Esi"])).toEqual([["Ama", "Kofi"], ["Yaw", "Esi"]]);
  });
  it("prints an odd final learner once without duplicating another report", () => {
    expect(pairReports(["Ama", "Kofi", "Yaw"])).toEqual([["Ama", "Kofi"], ["Yaw"]]);
  });
  it("produces no empty sheets for an empty class", () => { expect(pairReports([])).toEqual([]); });
});

describe("remembered report layout", () => {
  it("reopens on 2 per A4 only when that was the saved choice", () => {
    expect(readReportLayout("2")).toBe(2);
    expect(readReportLayout("1")).toBe(1);
  });
  it("defaults to 1 per A4 when nothing valid is saved", () => {
    expect(readReportLayout(null)).toBe(1);
    expect(readReportLayout("3")).toBe(1);
  });
});
