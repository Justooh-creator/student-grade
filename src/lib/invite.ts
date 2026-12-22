/** One-tap school invites: the School Code travels in the link and survives sign-up on this device. */
export const APP_URL = "https://edureportghana.com";
const PENDING_KEY = "edureport:pending-join";
const PENDING_DAYS = 14;

interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
const browserStore = (): Store | null => (typeof localStorage === "undefined" ? null : localStorage);

/** School Codes are exactly six letters or digits; anything else is ignored. */
export function normalizeJoinCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(code) ? code : null;
}

export function buildInviteLink(joinCode: string): string {
  return `${APP_URL}/?join=${normalizeJoinCode(joinCode) ?? joinCode.trim().toUpperCase()}`;
}

/** Staff invite: the one-tap link first, with the School Code kept for typing by hand. */
export function buildInviteMessage(schoolName: string, joinCode: string): string {
  const name = schoolName.trim() || "Our school";
  const code = joinCode.trim().toUpperCase();
  return `${name} is now set up on EduReport Ghana.\n\nTap this link to join our staff:\n${buildInviteLink(code)}\n\nSign in or create your account and you will be added automatically.\nSchool Code (if asked): ${code}`;
}

export function buildSchoolInviteUrl(schoolName: string, joinCode: string): string {
  return `https://wa.me/?text=${encodeURIComponent(buildInviteMessage(schoolName, joinCode))}`;
}

/** For a teacher whose headteacher has not set the school up yet. */
export function buildHeadInviteUrl(teacherName = ""): string {
  const from = teacherName.trim() ? ` — ${teacherName.trim()}` : "";
  const text = `Good day Sir/Madam. Please set up our school on EduReport Ghana so the staff can prepare terminal reports together.\n\n1. Open ${APP_URL}\n2. Create an account and choose "School Setup"\n3. Share the School Code with the staff on WhatsApp\n\nThank you${from}.`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function savePendingJoin(raw: unknown, store: Store | null = browserStore(), now = Date.now()): string | null {
  const code = normalizeJoinCode(raw);
  if (!code || !store) return code;
  try { store.setItem(PENDING_KEY, JSON.stringify({ code, at: now })); } catch { /* storage full or blocked: the code can still be typed */ }
  return code;
}

export function readPendingJoin(store: Store | null = browserStore(), now = Date.now()): string | null {
  if (!store) return null;
  try {
    const saved = JSON.parse(store.getItem(PENDING_KEY) ?? "null") as { code?: unknown; at?: unknown } | null;
    if (!saved || typeof saved.at !== "number" || now - saved.at > PENDING_DAYS * 86_400_000) return null;
    return normalizeJoinCode(saved.code);
  } catch { return null; }
}

export function clearPendingJoin(store: Store | null = browserStore()) {
  try { store?.removeItem(PENDING_KEY); } catch { /* nothing to clear */ }
}

/** Screens that stay open before a school is connected, so help, account and sign-out remain reachable. */
const OPEN_PATHS = ["/school-cloud", "/settings", "/help", "/feedback"];

/**
 * The School Setup / Join Your Staff step shows only when the server has confirmed the account has no
 * school. Offline or still-loading accounts are never held back, and the developer always passes.
 */
export function needsSchoolGate(status: string, isDeveloper: boolean | null, pathname: string): boolean {
  if (status !== "no-school" || isDeveloper !== false) return false;
  return !OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export type InviteAction = "join" | "already-member" | "other-school" | "wait";

/** What an opened invite link should do for the signed-in account. */
export function inviteAction(status: string, currentJoinCode: string | undefined, pendingCode: string): InviteAction {
  if (status === "no-school") return "join";
  if (status !== "synced") return "wait";
  return normalizeJoinCode(currentJoinCode) === pendingCode ? "already-member" : "other-school";
}
