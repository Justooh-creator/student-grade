/**
 * Quiet error monitoring. Problems are queued on the device (so they survive no-internet periods),
 * sent once the teacher is online and signed in, and never interrupt the teacher's work.
 */
import { supabase } from "@/integrations/supabase/client";
import { buildIncident, incidentKey, type IncidentKind, type IncidentReport } from "./health";
import { alertDeveloper } from "./monitor.functions";

const KEY = "edureport-incidents-v1";
const MAX_QUEUED = 20;
const seen = new Set<string>();
let flushing = false;

function read(): IncidentReport[] {
  try { const q = JSON.parse(window.localStorage.getItem(KEY) || "[]"); return Array.isArray(q) ? q : []; } catch { return []; }
}
function write(q: IncidentReport[]) {
  try { if (q.length) window.localStorage.setItem(KEY, JSON.stringify(q.slice(-MAX_QUEUED))); else window.localStorage.removeItem(KEY); } catch { /* storage full or blocked */ }
}

/** Record a problem once per visit; expected no-internet errors are skipped. Never throws. */
export function reportIncident(kind: IncidentKind, error: unknown) {
  if (typeof window === "undefined") return;
  try {
    const r = buildIncident(kind, error, window.location.pathname, navigator.userAgent);
    if (!r) return;
    const k = incidentKey(r);
    if (seen.has(k)) return;
    seen.add(k);
    write([...read(), r]);
    void flushIncidents();
  } catch { /* monitoring must never break the app */ }
}

export async function flushIncidents() {
  if (flushing || typeof window === "undefined" || !navigator.onLine) return;
  flushing = true;
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    for (let i = 0; i < MAX_QUEUED; i++) {
      const next = read()[0];
      if (!next) return;
      const { data: res, error } = await supabase.rpc("report_incident", { _kind: next.kind, _message: next.message, _route: next.route, _detail: next.detail, _device: next.device });
      if (error) return; // kept on the device and retried later
      const k = incidentKey(next);
      const q = read();
      const at = q.findIndex((r) => incidentKey(r) === k);
      if (at >= 0) q.splice(at, 1);
      write(q);
      const r = res as { id?: string; alert?: boolean } | null;
      if (r?.alert && r.id) void alertDeveloper({ data: { id: r.id } }).catch(() => undefined);
    }
  } catch { /* retried on the next report or when back online */ } finally { flushing = false; }
}

/** Listen for errors nobody caught. Returns a clean-up function. */
export function installMonitor() {
  const onError = (e: ErrorEvent) => reportIncident("other", e.error ?? e.message);
  const onRejection = (e: PromiseRejectionEvent) => reportIncident("other", e.reason);
  const onOnline = () => void flushIncidents();
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  window.addEventListener("online", onOnline);
  void flushIncidents();
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    window.removeEventListener("online", onOnline);
  };
}
