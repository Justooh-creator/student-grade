import { describe, expect, it } from "vitest";
import { effectiveHeadRemark, effectiveTeacherRemark, headRemarkFor, teacherRemarkFor } from "./ges";

describe("automatic headteacher remarks and under-50% override", () => {
  it("assigns performance-tiered headteacher remarks when blank", () => {
    expect(effectiveHeadRemark("", 85)).toBe(headRemarkFor(85));
    expect(effectiveHeadRemark(undefined, 74)).toBe(headRemarkFor(74));
    expect(effectiveHeadRemark("   ", 62)).toBe(headRemarkFor(62));
    expect(effectiveHeadRemark("", 52)).toBe(headRemarkFor(52));
    expect(effectiveHeadRemark("", 41)).toBe(headRemarkFor(41));
    expect(new Set([headRemarkFor(85), headRemarkFor(74), headRemarkFor(62), headRemarkFor(52), headRemarkFor(41)]).size).toBe(5);
  });

  it("always preserves a custom headteacher remark even when average is below 50%", () => {
    expect(effectiveHeadRemark("Keep pushing, we see your effort.", 38)).toBe("Keep pushing, we see your effort.");
    expect(effectiveHeadRemark("Excellent results. Your hard work is paying off. Keep it up!", 42)).toBe("Excellent results. Your hard work is paying off. Keep it up!");
  });

  it("overrides high-praise class teacher presets when learner average is below 50%", () => {
    expect(effectiveTeacherRemark("Excellent performance. Keep it up!", 45)).toBe(teacherRemarkFor(45));
    expect(effectiveTeacherRemark("Very good work. Aim higher.", 32)).toBe(teacherRemarkFor(32));
    expect(effectiveTeacherRemark("Good performance. Can do better.", 49.9)).toBe(teacherRemarkFor(49.9));
  });

  it("keeps class teacher presets at 50% or above and keeps constructive remarks below 50%", () => {
    expect(effectiveTeacherRemark("Excellent performance. Keep it up!", 50)).toBe("Excellent performance. Keep it up!");
    expect(effectiveTeacherRemark("Weak performance. Needs serious attention.", 35)).toBe("Weak performance. Needs serious attention.");
    expect(effectiveTeacherRemark("Has improved greatly this term.", 44)).toBe("Has improved greatly this term.");
  });

  it("does not apply numeric remark fallbacks to KG learners", () => {
    expect(effectiveTeacherRemark("", 0, true)).toBe("");
    expect(effectiveHeadRemark("", 0, true)).toBe("");
    expect(effectiveHeadRemark("Wonderful growth this term.", 0, true)).toBe("Wonderful growth this term.");
  });
});