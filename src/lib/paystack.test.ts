import { describe, expect, it } from "vitest";
import { PAYSTACK_PLANS, canBuySchoolPlan, findPaystackPlan } from "./paystack";

describe("plans on sale", () => {
  it("offers only whole-school plans at GH₵150 and GH₵350", () => {
    expect(PAYSTACK_PLANS.map((p) => [p.scope, p.terms, p.amount])).toEqual([["school", 1, 150], ["school", 3, 350]]);
  });
  it("still recognises a retired individual plan so an earlier payment can be confirmed", () => {
    expect(findPaystackPlan("ind-1")?.scope).toBe("individual");
    expect(findPaystackPlan("nope")).toBeUndefined();
  });
  it("lets only the headteacher pay for the school", () => {
    expect(canBuySchoolPlan("headteacher")).toBe(true);
    expect(canBuySchoolPlan("teacher")).toBe(false);
    expect(canBuySchoolPlan(undefined)).toBe(false);
  });
});
