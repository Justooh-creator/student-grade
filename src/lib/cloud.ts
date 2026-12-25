import { normalizeStudent } from "./store";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { applyRemote, getData, DEFAULT_SCHOOL, stripSchoolImages, stripStudentImages, keepLocalSchoolImages, keepLocalStudentPhoto, type Student, type School } from "./store";
import { queueKey, readMembership, readQueue, writeMembership } from "./syncQueue";
import { rebase, type SyncQueue } from "./syncMerge";
import { forgetSchoolOnDevice, readSchoolQueue, rebaseSchool, schoolQueueKey } from "./schoolSync";
import { toast } from "sonner";

export interface CloudState {
  status: "signed-out" | "loading" | "no-school" | "synced" | "saving" | "offline";
  schoolId?: string;
  schoolName?: string;
  joinCode?: string;
  role?: string;
  userId?: string;
  /** Pioneer Partner School recognition (set only by the developer). */
  pioneer?: { year: string; granted: string };
  /** School taken from this device's last successful sign-in because the cloud could not be reached. */
  cached?: boolean;
}

let state: CloudState = { status: "signed-out" };
const listeners = new Set<() => void>();
export function setCloud(patch: Partial<CloudState>, replace = false) {
  state = replace ? (patch as CloudState) : { ...state, ...patch };
  listeners.forEach((l) => l());
}
export function getCloud() { return state; }
export function useCloud() {
  // Start from the server-safe default so SSR and first client render match; the effect syncs real state.
  const [s, set] = useState<CloudState>({ status: "signed-out" });
  useEffect(() => {
    const l = () => set(state);
    listeners.add(l);
    l();
    return () => { listeners.delete(l); };
  }, []);
  return s;
}

const BACKUP_KEY = "sba-local-backup";

/**
 * Combine cloud learner rows with this device's unsent edits: pending marks are shown on top of
 * the cloud copy, pending removals stay removed and learners not yet uploaded stay on the list.
 */
export function withPendingEdits(local: Student[], remote: Student[], q: SyncQueue): Student[] {
  const byId = new Map(local.map((s) => [s.id, s]));
  const merged = remote
    .filter((s) => !q.students[s.id]?.delete)
    .map((s) => keepLocalStudentPhoto(byId.get(s.id), rebase(s, q.students[s.id])));
  const have = new Set(merged.map((s) => s.id));
  for (const c of Object.values(q.students)) {
    if (!c.create || have.has(c.id)) continue;
    const keep = byId.get(c.id) ?? c.snapshot;
    if (keep) merged.push(keep);
  }
  return merged;
}

/** Load the teacher's school membership and pull all records from the cloud. */
export async function loadSchool(userId: string) {
  setCloud({ status: "loading" }, true);
  // No internet: keep working with the school remembered on this device so edits are still queued.
  const offline = () => {
    const saved = readMembership(userId);
    const cached = saved ? { schoolId: saved.schoolId, ...(saved.schoolName ? { schoolName: saved.schoolName } : {}), ...(saved.role ? { role: saved.role } : {}), ...(saved.pioneer ? { pioneer: saved.pioneer } : {}) } : null;
    setCloud(cached ? { status: "offline", ...cached, userId, cached: true } : { status: "offline" }, true);
    return cached?.schoolId ?? null;
  };
  const { data: m, error: mErr } = await supabase.from("school_members").select("school_id, role").eq("user_id", userId).maybeSingle();
  if (mErr) return offline();
  const before = readMembership(userId);
  if (!m) {
    if (before) {
      // This device was in a school and the cloud now shows none. A dropped sign-in also reads as
      // "no school", so confirm the account and ask once more before erasing anything.
      const { data: who, error: whoErr } = await supabase.auth.getUser();
      if (whoErr || who.user?.id !== userId) return offline();
      const again = await supabase.from("school_members").select("school_id").eq("user_id", userId).maybeSingle();
      if (again.error) return offline();
      if (!again.data) {
        forgetSchoolOnDevice(userId, before.schoolId);
        applyRemote(() => ({ school: DEFAULT_SCHOOL, students: [] }));
        setCloud({ status: "no-school" }, true);
        toast.info(`You are no longer on the staff of ${before.schoolName || "this school"}.`, { description: "Its school details and learner records have been removed from this device. They remain safe with the school.", duration: 10000 });
        return null;
      }
      return loadSchool(userId);
    }
    writeMembership(userId, null); setCloud({ status: "no-school" }, true); return null;
  }
  // Moved to another school: unsent changes for the old school must never be sent or kept here.
  if (before && before.schoolId !== m.school_id) forgetSchoolOnDevice(userId, before.schoolId);
  const [{ data: school, error: sErr }, { data: rows, error: rErr }, { data: badge }] = await Promise.all([
    supabase.from("schools").select("id, name, details, created_by, updated_at, license_expires_at, license_permanent, license_terms, print_term_key, first_printed_at").eq("id", m.school_id).single(),
    supabase.from("school_students").select("data").eq("school_id", m.school_id),
    supabase.from("pioneer_schools").select("academic_year, granted_at").eq("school_id", m.school_id).maybeSingle(),
  ]);
  if (!school || sErr || rErr) return offline();
  // Keep a one-time backup of what was on this phone before joining the cloud.
  if (!localStorage.getItem(BACKUP_KEY)) {
    localStorage.setItem(BACKUP_KEY, JSON.stringify(getData()));
  }
  // Unsent School Details edits on this device stay on top of the cloud copy after a refresh.
  const details = rebaseSchool(school.details as Record<string, unknown>, readSchoolQueue(schoolQueueKey(userId, school.id))) as Partial<School>;
  const pending = readQueue(queueKey(userId, school.id));
  applyRemote((cur) => ({
    school: keepLocalSchoolImages(cur.school, { ...DEFAULT_SCHOOL, ...details, name: details.name || school.name }),
    students: withPendingEdits(cur.students, (rows ?? []).map((r) => normalizeStudent(r.data as unknown as Student)), pending),
  }));
  const pioneer = badge ? { pioneer: { year: badge.academic_year, granted: badge.granted_at } } : {};
  // Never cache the invitation secret for regular staff. Code is read only in School Cloud.
  writeMembership(userId, { schoolId: school.id, schoolName: school.name, role: m.role, ...pioneer });
  setCloud({ status: "synced", schoolId: school.id, schoolName: school.name, role: m.role, userId, ...pioneer }, true);
  return school.id;
}

/** Quick check that this account is still on its school's staff; a confirmed "no" reloads and clears the device. */
export async function recheckMembership(userId: string) {
  if (!state.schoolId) return;
  const { data, error } = await supabase.from("school_members").select("school_id").eq("user_id", userId).maybeSingle();
  if (!error && (!data || data.school_id !== state.schoolId)) await loadSchool(userId);
}

export function hasLocalBackup() {
  try {
    const b = JSON.parse(localStorage.getItem(BACKUP_KEY) || "null");
    return b && Array.isArray(b.students) && b.students.length > 0 ? (b.students as Student[]).length : 0;
  } catch { return 0; }
}

/** Upload the records that were on this phone before joining the school cloud. */
export async function uploadLocalBackup(userId: string) {
  const s = getCloud();
  if (!s.schoolId) throw new Error("Join a school first");
  const b = JSON.parse(localStorage.getItem(BACKUP_KEY) || "null") as { school?: School; students?: Student[] } | null;
  const students = b?.students ?? [];
  if (students.length) {
    const { error } = await supabase.from("school_students").upsert(
      students.map((st) => ({ id: st.id, school_id: s.schoolId!, class_id: st.classId, data: stripStudentImages(st) as never, updated_by: userId })),
    );
    if (error) throw error;
  }
  if (b?.school?.name) {
    const cur = getData().school;
    if (!cur.name) {
      await supabase.from("schools").update({ name: b.school.name, details: stripSchoolImages(b.school) as never, updated_at: new Date().toISOString() }).eq("id", s.schoolId);
    }
  }
  localStorage.setItem(BACKUP_KEY, JSON.stringify({ school: b?.school, students: [] }));
  await loadSchool(userId);
  return students.length;
}
