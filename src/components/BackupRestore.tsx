import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getData, updateData } from "@/lib/store";
import { assertSameSchool, backupFileName, buildBackup, mergeRestore, parseBackup, type BackupScope } from "@/lib/backup";
import { knownTermKeys, TERM_NAMES } from "@/lib/terms";
import { supabase } from "@/integrations/supabase/client";
import { downloadBlob } from "@/lib/download";
import { autoBackupFileName, ghanaTime } from "@/lib/health";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const FULL = "full";

export function BackupRestore({ canRestore, schoolId = null }: { canRestore: boolean; schoolId?: string | null }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState("");
  const [scope, setScope] = useState<string>(FULL);
  const [years, setYears] = useState<string[]>([]);
  const btn = "rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50";
  const field = "mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm";

  function chooseBackup() {
    if (schoolId && !canRestore) return;
    const data = getData();
    const active = data.school.academicYear || "2026/2027";
    const found = new Set<string>([active]);
    for (const key of knownTermKeys(data)) { const y = /^(\d{4}\/\d{4}) /.exec(key)?.[1]; if (y) found.add(y); }
    setYears([...found].sort());
    setYear(active);
    setScope(data.school.term || "Term 1");
    setOpen(true);
  }

  function exportBackup() {
    const data = getData();
    const chosen: BackupScope | null = scope === FULL ? null : { year, term: scope };
    const blob = new Blob([JSON.stringify(buildBackup(data, new Date(), schoolId, chosen), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = backupFileName(data.school.name, chosen, year);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    setOpen(false);
    toast.success(`Backup saved: ${chosen ? `${chosen.year} ${chosen.term}` : "all terms"} (${data.students.length} learners).`);
  }

  async function restore(file: File) {
    setBusy(true);
    try {
      const backup = parseBackup(await file.text());
      assertSameSchool(backup.schoolId, schoolId);
      const what = backup.termKey
        ? `Restore ${backup.termKey} records for ${backup.students.length} learner(s)? Only that term is replaced; other terms and learners added since are kept.`
        : `Restore ${backup.students.length} learner(s) and school details from this backup? Current text records will be replaced; photos, logos, signatures and stamps on this device are kept.`;
      if (!window.confirm(what)) return;
      updateData((cur) => mergeRestore(cur, backup));
      toast.success("Backup restored.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not restore backup.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <p className="font-bold">💾 Backup & Restore</p>
      <p className="mt-1 text-sm text-muted-foreground">Download a copy of your school details, learners, marks and remarks for one term or for all terms. Photos, logos, signatures and stamps are not included. The file is not encrypted — keep it safe — it contains learners' personal information.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(!schoolId || canRestore) && <button onClick={chooseBackup} className={btn}>Download backup</button>}
        {canRestore && (
          <>
            <button onClick={() => fileRef.current?.click()} disabled={busy} className="rounded-md border border-border px-4 py-2 text-sm font-bold disabled:opacity-50">Restore from backup</button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void restore(f); }} />
          </>
        )}
      </div>
      {canRestore && schoolId && <AutomaticBackups schoolId={schoolId} />}
      {!canRestore && <p className="mt-2 text-xs text-muted-foreground">Only the headteacher can download or restore school backups. Your changes still sync to School Cloud.</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Download backup</DialogTitle>
            <DialogDescription>Choose the academic year and term to include.</DialogDescription>
          </DialogHeader>
          <label className="block text-sm font-bold">Academic year
            <select className={`${field} num`} value={year} onChange={(e) => setYear(e.target.value)} disabled={scope === FULL}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="block text-sm font-bold">What to include
            <select className={field} value={scope} onChange={(e) => setScope(e.target.value)}>
              {TERM_NAMES.map((t) => <option key={t} value={t}>{t} only</option>)}
              <option value={FULL}>Full master backup (all terms and years)</option>
            </select>
          </label>
          <DialogFooter>
            <button onClick={exportBackup} className={btn}>Download</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface AutoBackup { id: string; taken_at: string; academic_year: string; term: string; learners: number; school_name: string }

/** Nightly copies kept by EduReport for this school; a downloaded copy restores with "Restore from backup". */
function AutomaticBackups({ schoolId }: { schoolId: string }) {
  const [rows, setRows] = useState<AutoBackup[] | null>(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let live = true;
    supabase.from("school_backups").select("id, taken_at, academic_year, term, learners, school_name").eq("school_id", schoolId).order("taken_at", { ascending: false }).limit(30)
      .then(({ data, error }) => { if (live && !error) setRows(data ?? []); });
    return () => { live = false; };
  }, [schoolId]);

  async function download(b: AutoBackup) {
    setBusy(b.id);
    const { data, error } = await supabase.from("school_backups").select("payload").eq("id", b.id).single();
    setBusy("");
    if (error || !data) { toast.error("Could not download this copy. Check your internet and try again."); return; }
    downloadBlob(new Blob([JSON.stringify(data.payload, null, 2)], { type: "application/json" }), autoBackupFileName(b.school_name, b.taken_at));
    toast.success("Backup copy saved to this device.");
  }

  if (!rows) return null;
  return (
    <div className="mt-4 border-t border-border pt-3" data-testid="auto-backups">
      <p className="text-sm font-bold">🛡️ Automatic backups</p>
      <p className="mt-1 text-xs text-muted-foreground">EduReport saves a copy of your school's records every night when something has changed. The newest 7 copies and the last copy of every term are kept. To go back to one, download it, then use "Restore from backup".</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">The first automatic copy will appear here after tonight.</p>
      ) : (
        <ul className="mt-2 max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {rows.map((b) => (
            <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-background p-2 text-sm">
              <span className="min-w-0">
                <span className="num block font-bold">{ghanaTime(b.taken_at)}</span>
                <span className="num block truncate text-xs text-muted-foreground">{`${b.academic_year} ${b.term}`.trim() || "Term not set"} · {b.learners} learners</span>
              </span>
              <button onClick={() => void download(b)} disabled={busy === b.id} className="shrink-0 rounded-md border border-border px-3 py-1.5 text-xs font-bold disabled:opacity-50">Download</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
