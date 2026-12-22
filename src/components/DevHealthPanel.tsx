import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/download";
import { autoBackupFileName, backupsHealthy, formatBytes, ghanaTime, kindLabel, whatsappIncidentText, type HealthCounts } from "@/lib/health";

interface IncidentRow { id: string; kind: string; severity: string; message: string; route: string | null; device: string | null; occurrences: number; first_seen: string; last_seen: string; resolved_at: string | null; school: string; person: string }
interface BackupRow { school_id: string; school: string; copies: number; latest_at: string; latest_id: string; learners: number; term: string }
interface Overview { counts: HealthCounts; incidents: IncidentRow[]; backups: BackupRow[] }

const DEV_WHATSAPP = "233530887628";

/** Developer-only health log: problems reported by teachers' devices and the automatic school backups. */
export function DevHealthPanel() {
  const [isDev, setIsDev] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showResolved, setShowResolved] = useState(false);
  const [health, setHealth] = useState<Overview | null>(null);

  const load = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("dev_health_overview");
    setBusy(false);
    if (error || !data) { toast.error("Could not load app health."); return; }
    setHealth(data as unknown as Overview);
  };

  useEffect(() => {
    supabase.rpc("is_developer").then(({ data }) => { if (data) { setIsDev(true); void load(); } });
  }, []);

  if (!isDev) return null;

  const resolve = async (ids: string[] | null) => {
    if (ids === null && !window.confirm("Mark every open problem as resolved?")) return;
    const { error } = await supabase.rpc("dev_resolve_incidents", { _ids: (ids ?? null) as unknown as string[] });
    if (error) { toast.error("Could not update the log."); return; }
    await load();
  };

  const runBackups = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("dev_run_backups");
    setBusy(false);
    if (error) { toast.error("The backup did not run."); return; }
    const r = data as { created?: number; unchanged?: number; failed?: number } | null;
    toast.success(`Backup finished: ${r?.created ?? 0} new, ${r?.unchanged ?? 0} unchanged${r?.failed ? `, ${r.failed} failed` : ""}.`);
    await load();
  };

  const download = async (b: BackupRow) => {
    const { data, error } = await supabase.from("school_backups").select("payload, taken_at").eq("id", b.latest_id).single();
    if (error || !data) { toast.error("Could not download this backup."); return; }
    downloadBlob(new Blob([JSON.stringify(data.payload, null, 2)], { type: "application/json" }), autoBackupFileName(b.school, data.taken_at));
  };

  const c = health?.counts;
  const now = new Date();
  const backupsOk = c ? backupsHealthy(c, now) : true;
  const incidents = (health?.incidents ?? []).filter((i) => showResolved || !i.resolved_at);
  const summary = c
    ? `${c.open} open problem${c.open === 1 ? "" : "s"} · ${c.last_backup_at ? `last backup ${ghanaTime(c.last_backup_at)}` : "no backup yet"}`
    : "Loading…";
  const tile = "rounded-md border border-border bg-background p-3";
  const label = "text-[11px] font-bold uppercase tracking-wider text-muted-foreground";

  return (
    <section className="rounded-lg border-2 border-amber-400 bg-card p-4 shadow-sm" data-testid="dev-health">
      <Button variant="ghost" className="h-auto w-full justify-between whitespace-normal p-0 text-left" aria-expanded={open} aria-controls="developer-health" onClick={() => setOpen(!open)}>
        <span className="min-w-0">
          <span className="block font-display text-base font-bold text-primary">🩺 Developer: App Health &amp; Backups</span>
          <span className="mt-1 block text-xs text-muted-foreground">{summary}</span>
        </span>
        <span className="ml-2 shrink-0 text-xs">{open ? "Hide" : "Show"}</span>
      </Button>

      {open && c && (
        <div id="developer-health" className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div className={tile}>
              <p className={label}>Open problems</p>
              <p className="num mt-1 text-2xl font-bold text-foreground">{c.open}</p>
              <p className={`text-xs ${c.open_critical ? "font-bold text-destructive" : "text-muted-foreground"}`}>{c.open_critical} urgent</p>
            </div>
            <div className={tile}>
              <p className={label}>Last 24 hours</p>
              <p className="num mt-1 text-2xl font-bold text-foreground">{c.new_24h}</p>
              <p className="text-xs text-muted-foreground">new · {c.schools_24h} school{c.schools_24h === 1 ? "" : "s"} affected</p>
            </div>
            <div className={tile}>
              <p className={label}>Automatic backups</p>
              <p className={`mt-1 text-sm font-bold ${backupsOk ? "text-primary" : "text-destructive"}`}>{backupsOk ? "Up to date" : c.last_backup_at ? "Needs attention" : "Not run yet"}</p>
              <p className="num text-xs text-muted-foreground">{c.schools_backed_up} of {c.staffed_schools} schools · {c.backup_copies} copies · {formatBytes(c.backup_bytes)}</p>
            </div>
            <div className={tile}>
              <p className={label}>Sync clashes waiting</p>
              <p className="num mt-1 text-2xl font-bold text-foreground">{c.pending_clashes}</p>
              <p className="text-xs text-muted-foreground">for teachers to review</p>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold">Problems reported by devices</p>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} /> Show resolved
              </label>
            </div>
            {incidents.length === 0 ? (
              <p className="mt-2 rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">No problems reported. Crashes, sync failures and scanner errors will appear here.</p>
            ) : (
              <ul className="mt-2 max-h-80 space-y-2 overflow-y-auto pr-1">
                {incidents.map((i) => (
                  <li key={i.id} className={`rounded-md border p-3 text-sm ${i.resolved_at ? "border-border opacity-60" : i.severity === "critical" ? "border-destructive/50 bg-destructive/5" : "border-border bg-background"}`}>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${i.severity === "critical" ? "bg-destructive text-destructive-foreground" : "bg-muted text-muted-foreground"}`}>{i.severity === "critical" ? "Urgent" : "Routine"}</span>
                      <span className="font-bold">{kindLabel(i.kind)}</span>
                      {i.occurrences > 1 && <span className="num text-xs text-muted-foreground">×{i.occurrences}</span>}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground"><b className="text-foreground">{i.school}</b> · {i.person} · <span className="num">{ghanaTime(i.last_seen)}</span>{i.route ? ` · ${i.route}` : ""}{i.device ? ` · ${i.device}` : ""}</p>
                    <p className="mt-1 break-words text-xs">{i.message}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold">
                      <a className="text-primary underline" target="_blank" rel="noreferrer" href={`https://wa.me/${DEV_WHATSAPP}?text=${encodeURIComponent(whatsappIncidentText({ ...i, at: i.last_seen }))}`}>Send to my WhatsApp</a>
                      {!i.resolved_at && <button className="text-primary underline" onClick={() => void resolve([i.id])}>Mark resolved</button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="text-sm font-bold">School backups</p>
            <p className="text-xs text-muted-foreground">Every night at 1:00 am a copy is made for each school whose records changed. The newest 7 copies are kept, plus the last copy of every term.</p>
            {health.backups.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No copies yet.</p>
            ) : (
              <ul className="mt-2 max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {health.backups.map((b) => (
                  <li key={b.school_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-background p-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{b.school || "Unnamed school"}</span>
                      <span className="num block text-xs text-muted-foreground">{ghanaTime(b.latest_at)} · {b.term.trim() || "term not set"} · {b.learners} learners · {b.copies} cop{b.copies === 1 ? "y" : "ies"}</span>
                    </span>
                    <Button size="sm" variant="outline" className="shrink-0" onClick={() => void download(b)}>Download</Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {c.open > 0 && <Button size="sm" variant="outline" onClick={() => void resolve(null)}>Resolve all</Button>}
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void runBackups()}>Back up now</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void load()}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />Refresh
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
