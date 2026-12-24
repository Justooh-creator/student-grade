import { expect, it } from "vitest";
import { announcementError, announcementTarget, whatsappPhone } from "./announcements";

it("accepts a Ghanaian WhatsApp phone in local or international format", () => {
  expect(whatsappPhone("0530887628")).toBe("233530887628");
  expect(whatsappPhone("+233 53 088 7628")).toBe("233530887628");
});
it("allows announcements without a WhatsApp action", () => { expect(announcementError("Term update", "Welcome back", "")).toBeNull(); });
it("rejects invalid WhatsApp destinations", () => { expect(announcementError("Term update", "Welcome back", "123")).not.toBeNull(); });

it("targets only the chosen school and includes its headteacher and staff", () => {
  expect(announcementTarget("school", "school-a", ["school-a", "school-b"])).toEqual({ audience: "all", school_id: "school-a" });
});
it("refuses a school broadcast without a valid selected school", () => {
  expect(announcementTarget("school", "", ["school-a"])).toBeNull();
  expect(announcementTarget("school", "missing", ["school-a"])).toBeNull();
});
it("clears school targeting when switching back to a general audience", () => {
  for (const audience of ["all", "heads", "unverified"]) expect(announcementTarget(audience, "school-a", ["school-a"])).toEqual({ audience, school_id: null });
});
