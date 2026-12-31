import { describe, expect, it } from "vitest";
import { pairReports } from "./reportPages";

describe("two reports per A4", () => {
  it("keeps class order and puts exactly two learners on each full sheet", () => {
    expect(pairReports(["Ama", "Kofi", "Yaw", "Esi"])).toEqual([["Ama", "Kofi"], ["Yaw", "Esi"]]);
  });
  it("prints an odd final learner once without duplicating another report", () => {
    expect(pairReports(["Ama", "Kofi", "Yaw"])).toEqual([["Ama", "Kofi"], ["Yaw"]]);
  });
  it("produces no empty sheets for an empty class", () => { expect(pairReports([])).toEqual([]); });
});
