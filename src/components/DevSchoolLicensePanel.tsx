import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { LICENSE_ADD_DAYS, LICENSE_REDUCE_DAYS, LOCK_TERMS, addedLicenseExpiry, canReduceLicense, lockTermKey, lockYearOptions, reducedLicenseExpiry } from "@/lib/devLicense";

type SchoolRow = {
  id: string; name: string; join_code: string; teacher_count: number; learner_count: number;
  license_expires_at: string | null; license_permanent: boolean; license_terms: number | null;
  print_term_key: string | null; first_printed_at: string | null;
};
type Action = "term" | "year" | "add" | "reduce" | "expire" | "reset_lock";

const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function status(s: SchoolRow): { label: string; active: boolean } {
  if (s.license_permanent) return { label: "Active · permanent", active: true };
  if (s.license_expires_at && new Date(s.license_expires_at) > new Date()) {
    const terms = s.license_terms ?? 1;
    return { label: `Active · ${terms === 1 ? "1 term" : `${terms} terms`}`, active: true };
  }
  if (s.license_expires_at) return { label: "Expired", active: false };
  return { label: "Unpaid", active: false };
}

/** New expiry if a term/year is added now (extends from the current expiry when still active). */
function nextExpiry(s: SchoolRow, days: number): string {
  const cur = s.license_expires_at ? new Date(s.license_expires_at).getTime() : 0;
  return day(new Date(Math.max(cur, Date.now()) + days * 86400000).toISOString());
}

/** Developer-only one-tap license manager for every registered school. Renders nothing for others. */
export function DevSchoolLicensePanel() {
  const [isDev, setIsDev] = useState(false);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<SchoolRow[]>([]);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [pioneers, setPioneers] = useState<Set<string>>(new Set());
  const years = lockYearOptions();
  const [lockYear, setLockYear] = useState(years[1] ?? "");
  const [lockTerm, setLockTerm] = useState<string>(LOCK_TERMS[0]);

  const load = async () => {
    const { data, error } = await supabase.rpc("dev_list_schools");
    if (error) { toast.error("Could not load schools."); return; }
    const list = (data as SchoolRow[]) ?? [];
    setRows(list);
    setSelected((cur) => (cur && list.some((r) => r.id === cur) ? cur : list[0]?.id ?? ""));
    const { data: badges } = await supabase.from("pioneer_schools").select("school_id");
    setPioneers(new Set((badges ?? []).map((b) => b.school_id)));
  };

  useEffect(() => {
    supabase.rpc("is_developer").then(({ data }) => { if (data) { setIsDev(true); load(); } });
  }, []);

  if (!isDev) return null;
  const s = rows.find((r) => r.id === selected);

  const run = async (action: Action) => {
    if (!s) return;
    const ask: Record<Action, string> = {
      term: `Activate 1 term for ${s.name}? New expiry: ${nextExpiry(s, 100)}.`,
      year: `Activate 1 year (3 terms) for ${s.name}? New expiry: ${nextExpiry(s, 365)}.`,
      add: `Add ${LICENSE_ADD_DAYS} days to ${s.name}'s license? New expiry: ${day((addedLicenseExpiry(s) ?? new Date()).toISOString())}.`,
      reduce: `Reduce ${s.name}'s license by ${LICENSE_REDUCE_DAYS} days? New expiry: ${day((reducedLicenseExpiry(s) ?? new Date()).toISOString())}.`,
      expire: `Expire ${s.name}'s license NOW? Every teacher in this school will lose Save/Print immediately.`,
      reset_lock: `Reset the print lock for ${s.name}? The license dates stay the same.`,
    };
    if (!window.confirm(ask[action])) return;
    setBusy(true);
    const { error } = await supabase.rpc("dev_set_school_license", { _school: s.id, _action: action });
    setBusy(false);
    if (error) { toast.error("Could not update this school's license."); return; }
    toast.success(action === "add" ? `License extended by ${LICENSE_ADD_DAYS} days` : action === "reduce" ? `License reduced by ${LICENSE_REDUCE_DAYS} days` : action === "expire" ? "License expired" : action === "reset_lock" ? "Print lock cleared" : "License activated");
    load();
  };

  const lockToTerm = async () => {
    if (!s) return;
    const key = lockTermKey(lockYear, lockTerm);
    if (!window.confirm(`Lock ${s.name}'s printing to ${key}? Teachers will only print and save reports for that term. The license dates stay the same.`)) return;
    setBusy(true);
    const { error } = await supabase.rpc("dev_lock_school_term", { _school: s.id, _term_key: key });
    setBusy(false);
    if (error) { toast.error("Could not set this school's print lock."); return; }
    toast.success(`Print lock set to ${key}`);
    load();
  };

  const togglePioneer = async () => {
    if (!s) return;
    const on = !pioneers.has(s.id);
    if (!window.confirm(on ? `Give ${s.name} the Pioneer Partner School badge?` : `Remove the Pioneer Partner School badge from ${s.name}?`)) return;
    setBusy(true);
    const { error } = await supabase.rpc("dev_set_school_pioneer", { _school: s.id, _on: on });
    setBusy(false);
    if (error) { toast.error("Could not change the Pioneer badge."); return; }
    toast.success(on ? "Pioneer badge given" : "Pioneer badge removed");
    load();
  };

  const st = s ? status(s) : null;
  const activeSchools = rows.filter((r) => status(r).active).length;
  return (
    <section className="rounded-lg border-2 border-amber-400 bg-card p-4 shadow-sm">
      <Button variant="ghost" className="h-auto w-full justify-between whitespace-normal p-0 text-left" aria-expanded={open} aria-controls="developer-school-licenses" onClick={() => setOpen(!open)}>
        <span className="min-w-0">
          <span className="block font-display text-base font-bold text-primary">🛠️ Developer: School licenses</span>
          <span className="mt-1 block text-xs text-muted-foreground">{rows.length} registered school{rows.length === 1 ? "" : "s"} · {activeSchools} active</span>
        </span>
        <span className="ml-2 shrink-0 text-xs">{open ? "Hide" : "Show"}</span>
      </Button>
      {open && <div id="developer-school-licenses" className="mt-3">
      <label className="block text-sm font-bold">Registered schools ({rows.length})
        <select aria-label="Registered schools" value={selected} onChange={(e) => setSelected(e.target.value)}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
          {rows.map((r) => (
            <option key={r.id} value={r.id}>{r.name || "Unnamed school"} · {r.join_code} · {r.teacher_count} teacher{r.teacher_count === 1 ? "" : "s"} · {r.learner_count} learner{r.learner_count === 1 ? "" : "s"}</option>
          ))}
        </select>
      </label>
      {s && st && (
        <>
          <dl className="mt-3 grid gap-1 rounded-md border border-border p-3 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Status</dt><dd className={`font-bold ${st.active ? "text-primary" : "text-destructive"}`}>{st.label}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Learners</dt><dd className="font-semibold">{s.learner_count} learner{s.learner_count === 1 ? "" : "s"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Expiry date</dt><dd className="font-semibold">{s.license_permanent ? "Never" : s.license_expires_at ? day(s.license_expires_at) : "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Print lock</dt><dd className="text-right font-semibold">{s.print_term_key ? `Locked to ${s.print_term_key}` : "Open"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-muted-foreground">First print</dt><dd className="font-semibold">{s.first_printed_at ? day(s.first_printed_at) : "—"}</dd></div>
          </dl>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button disabled={busy} onClick={() => run("term")}>Activate 1 Term</Button>
            <Button disabled={busy} onClick={() => run("year")}>Activate 1 Year</Button>
            <Button className="h-auto min-h-9 whitespace-normal" disabled={busy || !canReduceLicense(s)} variant="outline" onClick={() => run("reduce")}>− Reduce by {LICENSE_REDUCE_DAYS} days</Button>
            <Button className="h-auto min-h-9 whitespace-normal" disabled={busy || !canReduceLicense(s)} variant="outline" onClick={() => run("add")}>+ Add {LICENSE_ADD_DAYS} days</Button>
            <Button disabled={busy} variant="outline" onClick={() => run("reset_lock")}>Reset print lock</Button>
            <Button disabled={busy} variant="destructive" onClick={() => run("expire")}>Expire now</Button>
          </div>
          <fieldset className="mt-3 rounded-md border border-border p-3 text-sm">
            <legend className="px-1 font-bold">Lock to term</legend>
            <div className="grid grid-cols-2 gap-2">
              <select aria-label="Lock academic year" value={lockYear} onChange={(e) => setLockYear(e.target.value)} className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm">
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <select aria-label="Lock term" value={lockTerm} onChange={(e) => setLockTerm(e.target.value)} className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm">
                {LOCK_TERMS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <Button className="mt-2 w-full" disabled={busy || (s.license_terms ?? 1) !== 1 || s.license_permanent} variant="outline" onClick={lockToTerm}>Lock to this term</Button>
            <p className="mt-2 text-xs text-muted-foreground">For 1-term licenses: printing and saving reports stays limited to the chosen term until the license is renewed or the lock is reset.</p>
          </fieldset>
          <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-border p-3 text-sm">
            <span>🎖️ Pioneer badge: <b>{pioneers.has(s.id) ? "On" : "Off"}</b></span>
            <Button size="sm" variant="outline" disabled={busy} onClick={togglePioneer}>{pioneers.has(s.id) ? "Remove badge" : "Give badge"}</Button>
          </div>
        </>
      )}
      {rows.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No schools registered yet.</p>}
      <p className="mt-2 text-xs text-muted-foreground">Only visible to the developer account. 1 term = 100 days, 1 year = 365 days, added on top of any days left. Each confirmed tap of Add or Reduce adjusts an active license by 10 days without changing its print lock.</p>
      </div>}
    </section>
  );
}
