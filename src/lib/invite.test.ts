import { describe, expect, it } from "vitest";
import { buildInviteLink, buildInviteMessage, clearPendingJoin, inviteAction, needsSchoolGate, normalizeJoinCode, readPendingJoin, savePendingJoin } from "./invite";

function memoryStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } };
}

describe("school onboarding step", () => {
  it("holds a newly registered account with no school away from the four main tabs", () => {
    for (const path of ["/setup", "/students", "/sba-details", "/class-report/b4", "/broadsheet"]) {
      expect(needsSchoolGate("no-school", false, path)).toBe(true);
    }
  });
  it("lets existing school members and the developer straight through", () => {
    expect(needsSchoolGate("synced", false, "/setup")).toBe(false);
    expect(needsSchoolGate("saving", false, "/students")).toBe(false);
    expect(needsSchoolGate("no-school", true, "/setup")).toBe(false);
  });
  it("never holds back an account whose school could not be checked (offline or still loading)", () => {
    expect(needsSchoolGate("offline", false, "/setup")).toBe(false);
    expect(needsSchoolGate("loading", false, "/setup")).toBe(false);
    expect(needsSchoolGate("no-school", null, "/setup")).toBe(false);
  });
  it("keeps help, feedback, settings and the school page reachable", () => {
    for (const path of ["/help", "/feedback", "/settings", "/school-cloud"]) {
      expect(needsSchoolGate("no-school", false, path)).toBe(false);
    }
  });
});

describe("one-tap invite links", () => {
  it("accepts only six-character School Codes", () => {
    expect(normalizeJoinCode(" 72ca39 ")).toBe("72CA39");
    expect(normalizeJoinCode("72CA3")).toBeNull();
    expect(normalizeJoinCode("72CA39X")).toBeNull();
    expect(normalizeJoinCode("72-A39")).toBeNull();
    expect(normalizeJoinCode(undefined)).toBeNull();
  });
  it("puts the code in the link and keeps it readable for manual entry", () => {
    expect(buildInviteLink("72ca39")).toBe("https://edureportghana.com/?join=72CA39");
    const msg = buildInviteMessage("Dabala Junction D/A Basic Sch.", "72ca39");
    expect(msg).toContain("https://edureportghana.com/?join=72CA39");
    expect(msg).toContain("School Code (if asked): 72CA39");
    expect(msg.toLowerCase()).not.toContain("cloud");
  });
  it("keeps the invite through sign-up and email verification, then forgets it after two weeks", () => {
    const store = memoryStore();
    expect(savePendingJoin("8bf114", store, 1_000)).toBe("8BF114");
    expect(readPendingJoin(store, 1_000 + 3 * 86_400_000)).toBe("8BF114");
    expect(readPendingJoin(store, 1_000 + 15 * 86_400_000)).toBeNull();
    clearPendingJoin(store);
    expect(readPendingJoin(store, 2_000)).toBeNull();
  });
  it("ignores a broken link instead of saving it", () => {
    const store = memoryStore();
    expect(savePendingJoin("hello", store)).toBeNull();
    expect(readPendingJoin(store)).toBeNull();
  });
  it("joins only accounts with no school and never moves a teacher out of their current school", () => {
    expect(inviteAction("no-school", undefined, "72CA39")).toBe("join");
    expect(inviteAction("synced", "72CA39", "72CA39")).toBe("already-member");
    expect(inviteAction("synced", "8BF114", "72CA39")).toBe("other-school");
    expect(inviteAction("offline", "8BF114", "72CA39")).toBe("wait");
    expect(inviteAction("loading", undefined, "72CA39")).toBe("wait");
  });
});
