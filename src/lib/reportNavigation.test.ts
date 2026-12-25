import { expect, it } from "vitest";
import { activeReportLearner, canInviteStaff } from "./reportNavigation";
const learners = [{ id: "ama", classId: "b4" }, { id: "kofi", classId: "b4" }, { id: "esi", classId: "b5" }];
it("opens the exact active SBA learner", () => { expect(activeReportLearner("/sba-details", "b4", "kofi", learners)).toBe("kofi"); });
it("uses the displayed default learner when SBA has no learner parameter", () => { expect(activeReportLearner("/sba-details", "b4", undefined, learners)).toBe("ama"); });
it("does not carry a learner from another class or an empty class", () => { expect(activeReportLearner("/sba-details", "b4", "esi", learners)).toBe("ama"); expect(activeReportLearner("/sba-details", "b1", "kofi", learners)).toBeUndefined(); });
it("normal browsing always keeps the report list", () => { for (const path of ["/setup", "/students", "/class-report/b4", "/report/kofi"]) expect(activeReportLearner(path, "b4", "kofi", learners)).toBeUndefined(); });
it("only heads and developers can invite staff", () => { expect(canInviteStaff("headteacher")).toBe(true); expect(canInviteStaff("teacher")).toBe(false); expect(canInviteStaff(undefined)).toBe(false); expect(canInviteStaff("teacher", true)).toBe(true); });
