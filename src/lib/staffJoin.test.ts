import { expect, it } from "vitest";
import { headteacherIds, staffJoinPayload } from "./staffJoin";
it("alerts headteachers, never ordinary staff", () => { expect(headteacherIds([{ user_id: "head", role: "headteacher" }, { user_id: "teacher", role: "teacher" }, { user_id: "head", role: "headteacher" }])).toEqual(["head"]); });
it("links the named new-staff alert to staff management and deduplicates by notice", () => { expect(staffJoinPayload("Ama", "Our School", "notice")).toEqual({ title: "New Staff Joined", body: "Ama has joined Our School's School Cloud.", url: "/school-cloud", tag: "edureport-staff-notice" }); });
