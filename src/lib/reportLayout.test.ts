import { describe, expect, it } from "vitest";
import { schoolHeaderClass } from "./reportLayout";

describe("schoolHeaderClass", () => {
  it("keeps standard 18pt heading for short school names", () => {
    expect(schoolHeaderClass("Awuyakope D/A Basic")).toContain("text-[18pt]");
  });

  it("scales down long school names like Dabala Junction D/A Basic School", () => {
    expect(schoolHeaderClass("Dabala Junction D/A Basic School")).toContain("text-[13.5pt]");
    expect(schoolHeaderClass("Dabala Junction D/A Basic School", true)).toContain("text-[13pt]");
  });

  it("handles very long school names without crashing on empty input", () => {
    expect(schoolHeaderClass("A".repeat(45))).toContain("text-[12pt]");
    expect(schoolHeaderClass(undefined)).toContain("text-[18pt]");
  });
});