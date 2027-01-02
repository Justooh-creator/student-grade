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
    expect(effectiveHeadRemark("Excellent pupil, but must read more at home.", 42)).toBe("Excellent pupil, but must read more at home.");
  });

  it("replaces high-praise headteacher presets when the average is below 50%", () => {
    const low = "Below expectation. Stay focused and seek close support to improve next term.";
    for (const preset of [
      "Outstanding performance! You make the school proud. Keep shining.",
      "Excellent results. Your hard work is paying off. Keep it up!",
      "Very good performance. Well done; aim even higher next term.",
      "Good work. You have what it takes to reach the top. Keep pushing.",
      "A commendable effort. With more focus you will excel.",
    ]) expect(effectiveHeadRemark(preset, 49.9)).toBe(low);
  });

  it("keeps headteacher presets at 50% or above and encouraging presets below 50%", () => {
    expect(effectiveHeadRemark("Excellent results. Your hard work is paying off. Keep it up!", 50)).toBe("Excellent results. Your hard work is paying off. Keep it up!");
    expect(effectiveHeadRemark("Keep trying. With extra support and practice you will improve.", 30)).toBe("Keep trying. With extra support and practice you will improve.");
    expect(effectiveHeadRemark("Outstanding performance! You make the school proud. Keep shining.", 20, true)).toBe("Outstanding performance! You make the school proud. Keep shining.");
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