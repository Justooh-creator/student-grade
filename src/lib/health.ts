/**
 * App health: turn a caught error into a short, privacy-safe incident and word the developer's
 * alerts. Incidents never carry learner data: only the error text, the screen and the device type.
 */
export type IncidentKind = "crash" | "sync" | "scan" | "other";
export interface IncidentReport { kind: IncidentKind; message: string; route: string; detail: string; device: string }

export interface HealthCounts {
  open: number; open_critical: number; new_24h: number; critical_24h: number; schools_24h: number;
  pending_clashes: number; last_backup_at: string | null; last_backup_failed: number;
  schools_backed_up: number; staffed_schools: number; backup_copies: number; backup_bytes: number;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const m = (error as { message?: unknown }).message;
    if (typeof m === "string" && m) return m;
    try { return JSON.stringify(error).slice(0, 300); } catch { return "Unknown problem"; }
  }
  return error == null ? "Unknown problem" : String(error);
}

/** No-internet, cancelled-request and stale-page errors are expected on school networks, not faults. */
const NOISE = /failed to fetch|load failed|networkerror|network request failed|fetch failed|aborted|aborterror|the user aborted|resizeobserver loop|^script error\.?$|dynamically imported module|importing a module script failed|jwt expired|no internet/i;
export function isNoise(message: string): boolean { return NOISE.test(message); }

export function shortDevice(userAgent: string): string {
  const os = /android/i.test(userAgent) ? "Android" : /iphone|ipad|ipod/i.test(userAgent) ? "iPhone/iPad" : /windows/i.test(userAgent) ? "Windows" : /mac os/i.test(userAgent) ? "Mac" : /linux/i.test(userAgent) ? "Linux" : "Unknown device";
  const browser = /edg\//i.test(userAgent) ? "Edge" : /samsungbrowser/i.test(userAgent) ? "Samsung Internet" : /opr\/|opera/i.test(userAgent) ? "Opera" : /firefox/i.test(userAgent) ? "Firefox" : /chrome|crios/i.test(userAgent) ? "Chrome" : /safari/i.test(userAgent) ? "Safari" : "browser";
  return `${os} · ${browser}`;
}

/** Null when the error is expected noise and should not be logged. */
export function buildIncident(kind: IncidentKind, error: unknown, route: string, userAgent: string): IncidentReport | null {
  const message = errorMessage(error).replace(/\s+/g, " ").trim().slice(0, 300);
  if (!message || isNoise(message)) return null;
  const stack = error instanceof Error && error.stack ? error.stack.split("\n").slice(0, 8).join("\n") : "";
  return { kind, message, route: route.slice(0, 120), detail: stack.slice(0, 1500), device: shortDevice(userAgent) };
}

export const incidentKey = (r: Pick<IncidentReport, "kind" | "message">) => `${r.kind}|${r.message.toLowerCase().replace(/[0-9]+/g, "#").slice(0, 160)}`;

const KIND_LABEL: Record<string, string> = { crash: "Screen crashed", sync: "Records not saving to the school", scan: "Register scanner problem", other: "Unexpected error" };
export const kindLabel = (kind: string) => KIND_LABEL[kind] ?? "Unexpected error";

/** Ghana time is UTC. */
export function ghanaTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "";
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
}

export interface IncidentLine { kind: string; message: string; school: string; person: string; at: string; route?: string | null; occurrences?: number }

export function alertPush(i: IncidentLine): { title: string; body: string } {
  return { title: `EduReport alert: ${i.school}`, body: `${kindLabel(i.kind)} for ${i.person} at ${ghanaTime(i.at).slice(11)}. ${i.message}`.slice(0, 180) };
}

export function whatsappIncidentText(i: IncidentLine): string {
  return [
    "*EduReport incident*",
    `School: ${i.school}`,
    `Person: ${i.person}`,
    `When: ${ghanaTime(i.at)} GMT`,
    `Issue: ${kindLabel(i.kind)}`,
    i.route ? `Screen: ${i.route}` : "",
    `Details: ${i.message}`,
    (i.occurrences ?? 1) > 1 ? `Repeated: ${i.occurrences} times` : "",
  ].filter(Boolean).join("\n");
}

export function backupAgeHours(lastBackupAt: string | null, now: Date): number | null {
  if (!lastBackupAt) return null;
  const t = new Date(lastBackupAt).getTime();
  return Number.isNaN(t) ? null : Math.max(0, (now.getTime() - t) / 3_600_000);
}

/** The nightly backup is late when none has run for 36 hours, or the last run had a failure. */
export function backupsHealthy(c: Pick<HealthCounts, "last_backup_at" | "last_backup_failed">, now: Date): boolean {
  const age = backupAgeHours(c.last_backup_at, now);
  return age !== null && age <= 36 && c.last_backup_failed === 0;
}

export function dailySummaryPush(c: HealthCounts, now: Date): { title: string; body: string } {
  const issues = c.new_24h === 0
    ? "No new problems today"
    : `${c.new_24h} new problem${c.new_24h === 1 ? "" : "s"} today (${c.critical_24h} urgent) in ${c.schools_24h} school${c.schools_24h === 1 ? "" : "s"}`;
  const open = c.open ? `, ${c.open} still open` : "";
  const backups = backupsHealthy(c, now)
    ? `Backups OK: ${c.schools_backed_up} of ${c.staffed_schools} schools`
    : c.last_backup_at ? "Backups need attention" : "No backup has run yet";
  const clashes = c.pending_clashes ? ` ${c.pending_clashes} sync clash${c.pending_clashes === 1 ? "" : "es"} waiting for review.` : "";
  return { title: "EduReport daily health", body: `${issues}${open}. ${backups}.${clashes}` };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function autoBackupFileName(school: string, takenAt: string): string {
  const safe = (school || "school").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "school";
  return `edureport-auto-backup-${safe}-${takenAt.slice(0, 10)}.json`;
}
