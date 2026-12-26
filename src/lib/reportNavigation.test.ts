import { expect, it } from "vitest";
import { activeReportLearner, canInviteStaff } from "./reportNavigation";
const learners = [{ id: "ama", classId: "b4" }, { id: "kofi", classId: "b4" }, { id: "esi", classId: "b5" }];
it("opens the exact active SBA learner", () => { expect(activeReportLearner("/sba-details", "b4", "kofi", learners)).toBe("kofi"); });
it("keeps the class report list when the teacher only opened SBA without picking a learner", () => { expect(activeReportLearner("/sba-details", "b4", undefined, learners)).toBeUndefined(); });
it("opens any learner the teacher picked, from the second to the last", () => { expect(activeReportLearner("/sba-details", "b4", "kofi", learners)).toBe("kofi"); expect(activeReportLearner("/sba-details", "b5", "esi", learners)).toBe("esi"); });
it("does not carry a learner from another class or an empty class", () => { expect(activeReportLearner("/sba-details", "b4", "esi", learners)).toBeUndefined(); expect(activeReportLearner("/sba-details", "b1", "kofi", learners)).toBeUndefined(); });
it("normal browsing always keeps the report list", () => { for (const path of ["/setup", "/students", "/class-report/b4", "/report/kofi"]) expect(activeReportLearner(path, "b4", "kofi", learners)).toBeUndefined(); });
it("only heads and developers can invite staff", () => { expect(canInviteStaff("headteacher")).toBe(true); expect(canInviteStaff("teacher")).toBe(false); expect(canInviteStaff(undefined)).toBe(false); expect(canInviteStaff("teacher", true)).toBe(true); });
