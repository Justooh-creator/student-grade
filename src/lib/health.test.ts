import { describe, expect, it } from "vitest";
import { alertPush, autoBackupFileName, backupsHealthy, buildIncident, dailySummaryPush, incidentKey, isNoise, shortDevice, whatsappIncidentText, type HealthCounts } from "./health";
import { parseBackup } from "./backup";

const counts: HealthCounts = { open: 0, open_critical: 0, new_24h: 0, critical_24h: 0, schools_24h: 0, pending_clashes: 0, last_backup_at: "2026-12-22T01:00:00Z", last_backup_failed: 0, schools_backed_up: 6, staffed_schools: 6, backup_copies: 6, backup_bytes: 1000 };
const now = new Date("2026-12-22T18:00:00Z");

describe("incident capture", () => {
  it("ignores no-internet and cancelled requests", () => {
    for (const m of ["TypeError: Failed to fetch", "Load failed", "The user aborted a request.", "Failed to fetch dynamically imported module: /x.js", "ResizeObserver loop limit exceeded"]) {
      expect(isNoise(m)).toBe(true);
      expect(buildIncident("sync", new Error(m), "/sba", "")).toBeNull();
    }
  });
  it("keeps a real fault with screen and device but no long stack", () => {
    const e = new Error("Cannot read properties of null (reading 'trim')");
    const r = buildIncident("crash", e, "/students", "Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile");
    expect(r?.message).toBe("Cannot read properties of null (reading 'trim')");
    expect(r?.route).toBe("/students");
    expect(r?.device).toBe("Android · Chrome");
    expect((r?.detail ?? "").split("\n").length).toBeLessThanOrEqual(8);
  });
  it("reads database-style error objects", () => {
    expect(buildIncident("sync", { message: "permission denied for table school_students", code: "42501" }, "/sba", "")?.message).toBe("permission denied for table school_students");
  });
  it("treats repeats that differ only by numbers as the same problem", () => {
    expect(incidentKey({ kind: "sync", message: "Row 12 rejected" })).toBe(incidentKey({ kind: "sync", message: "Row 40 rejected" }));
  });
  it("names common devices", () => {
    expect(shortDevice("Mozilla/5.0 (Windows NT 10.0) Edg/120")).toBe("Windows · Edge");
  });
});

describe("developer alerts", () => {
  const line = { kind: "crash", message: "Cannot read properties of null", school: "Dabala Junction D/A", person: "Ama Mensah", at: "2026-12-22T14:32:10Z", route: "/sba", occurrences: 3 };
  it("names the school, time and issue in plain words", () => {
    const p = alertPush(line);
    expect(p.title).toBe("EduReport alert: Dabala Junction D/A");
    expect(p.body).toContain("Screen crashed for Ama Mensah at 14:32");
    expect(p.body.length).toBeLessThanOrEqual(180);
  });
  it("builds the WhatsApp text", () => {
    const t = whatsappIncidentText(line);
    expect(t).toContain("School: Dabala Junction D/A");
    expect(t).toContain("When: 2026-12-22 14:32 GMT");
    expect(t).toContain("Repeated: 3 times");
  });
  it("gives a quiet daily summary when nothing went wrong", () => {
    expect(dailySummaryPush(counts, now).body).toBe("No new problems today. Backups OK: 6 of 6 schools.");
  });
  it("counts problems, open items and clashes", () => {
    const b = dailySummaryPush({ ...counts, new_24h: 3, critical_24h: 1, schools_24h: 2, open: 4, pending_clashes: 1 }, now).body;
    expect(b).toBe("3 new problems today (1 urgent) in 2 schools, 4 still open. Backups OK: 6 of 6 schools. 1 sync clash waiting for review.");
  });
  it("flags a late or failed backup", () => {
    expect(backupsHealthy({ last_backup_at: "2026-12-20T01:00:00Z", last_backup_failed: 0 }, now)).toBe(false);
    expect(backupsHealthy({ last_backup_at: "2026-12-22T01:00:00Z", last_backup_failed: 1 }, now)).toBe(false);
    expect(backupsHealthy({ last_backup_at: null, last_backup_failed: 0 }, now)).toBe(false);
    expect(dailySummaryPush({ ...counts, last_backup_at: null }, now).body).toContain("No backup has run yet");
  });
});

describe("automatic backup files", () => {
  it("are named by school and date", () => {
    expect(autoBackupFileName("Dabala Junction D/A", "2026-12-22T01:00:03Z")).toBe("edureport-auto-backup-dabala-junction-d-a-2026-12-22.json");
  });
  it("open with the normal Restore from backup", () => {
    const file = { format: "edureport-backup", version: 3, schoolId: "s1", termKey: null, createdAt: "2026-12-22T01:00:03Z", data: { school: { name: "Test" }, students: [{ id: "a", name: "Ama" }] }, extras: { attendance: [] } };
    const b = parseBackup(JSON.stringify(file));
    expect(b.schoolId).toBe("s1");
    expect(b.termKey).toBeNull();
    expect(b.students).toHaveLength(1);
  });
});
