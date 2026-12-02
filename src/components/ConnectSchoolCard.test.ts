import { describe, expect, it } from "vitest";
import { buildSchoolInviteUrl } from "./ConnectSchoolCard";
import { conversionPercent } from "./DevPulsePanel";

describe("ConnectSchoolCard and DevPulsePanel helpers", () => {
  it("builds a WhatsApp invite link with the school name and uppercased 6-character code", () => {
    const url = buildSchoolInviteUrl("Apam Primary B School", "ap49b2");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    const decoded = decodeURIComponent(url.replace("https://wa.me/?text=", ""));
    expect(decoded).toContain("Apam Primary B School");
    expect(decoded).toContain("AP49B2");
    expect(decoded).toContain("https://edureportghana.com");
  });

  it("computes school conversion percentage safely including zero total", () => {
    expect(conversionPercent(0, 0)).toBe(0);
    expect(conversionPercent(17, 58)).toBe(29);
    expect(conversionPercent(10, 10)).toBe(100);
  });
});