import { describe, expect, it } from "vitest";
import { SPIP_CATEGORIES, expectedGrant, spipEnrolment, spipEntryError, spipLedger, spipSummary } from "./spip";

describe("SPIP & Capitation Grant", () => {
  it("has the six GES spending lines", () => {
    expect(SPIP_CATEGORIES.map((c) => c.key)).toEqual(["tlm", "inset", "repairs", "sports", "sanitation", "admin"]);
  });

  it("counts enrolment by stage and gender, streams included", () => {
    const e = spipEnrolment([
      { classId: "kg1", gender: "Male" }, { classId: "kg2", gender: "Female" },
      { classId: "b1", gender: "Male" }, { classId: "b6b", gender: "Female" }, { classId: "b4" },
      { classId: "b7a", gender: "Female" }, { classId: "b9", gender: "Male" },
      { classId: "nursery1", gender: "Male" },
    ]);
    expect(e.rows).toEqual([
      { stage: "KG", boys: 1, girls: 1, unspecified: 0, total: 2 },
      { stage: "Primary", boys: 1, girls: 1, unspecified: 1, total: 3 },
      { stage: "JHS", boys: 1, girls: 1, unspecified: 0, total: 2 },
    ]);
    expect(e.total.total).toBe(7);
  });

  it("works out the expected grant from enrolment and the rate per learner", () => {
    expect(expectedGrant(398, 10)).toBe(3980);
    expect(expectedGrant(3, 0.1)).toBe(0.3);
    expect(expectedGrant(50, 0)).toBe(0);
  });

  it("sums grant received, payments, balance and each line against its budget", () => {
    const s = spipSummary([
      { kind: "income", category: "", amount: 2000 },
      { kind: "expense", category: "tlm", amount: 450.1 },
      { kind: "expense", category: "tlm", amount: 49.9 },
      { kind: "expense", category: "repairs", amount: 300 },
    ], { tlm: 600, repairs: 250 });
    expect(s.received).toBe(2000);
    expect(s.spent).toBe(800);
    expect(s.balance).toBe(1200);
    expect(s.planned).toBe(850);
    expect(s.lines.find((l) => l.key === "tlm")).toMatchObject({ budget: 600, spent: 500, remaining: 100 });
    expect(s.lines.find((l) => l.key === "repairs")).toMatchObject({ spent: 300, remaining: -50 });
    expect(s.lines.find((l) => l.key === "sports")).toMatchObject({ budget: 0, spent: 0, remaining: 0 });
  });

  it("refuses incomplete or impossible entries", () => {
    const ok = { kind: "expense" as const, entry_date: "2026-12-20", description: "Chalk", payee: "Shop", pv_no: "PV 001", receipt_ref: "", category: "tlm", amount: "45.50" };
    const today = "2026-12-22";
    expect(spipEntryError(ok, today)).toBeNull();
    expect(spipEntryError({ ...ok, entry_date: "2026-12-23" }, today)).toMatch(/future/);
    expect(spipEntryError({ ...ok, description: "  " }, today)).toMatch(/what the money/);
    expect(spipEntryError({ ...ok, amount: "0" }, today)).toMatch(/valid amount/);
    expect(spipEntryError({ ...ok, amount: "1.234" }, today)).toMatch(/two decimal/);
    expect(spipEntryError({ ...ok, category: "" }, today)).toMatch(/spending line/);
    expect(spipEntryError({ ...ok, pv_no: "" }, today)).toMatch(/PV/);
    expect(spipEntryError({ ...ok, kind: "income", category: "", pv_no: "" }, today)).toBeNull();
  });

  it("lists the cash book in date order with a running balance", () => {
    const l = spipLedger([
      { kind: "expense", amount: 100, entry_date: "2026-11-03" },
      { kind: "income", amount: 500, entry_date: "2026-11-01" },
      { kind: "expense", amount: 150.5, entry_date: "2026-11-10" },
    ]);
    expect(l.map((e) => e.balance)).toEqual([500, 400, 249.5]);
  });
});
