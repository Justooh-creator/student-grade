import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ClipboardList, Printer, Trash2 } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { CameraButton } from "@/components/CameraCapture";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useCloud } from "@/lib/cloud";
import { useAppData, type School } from "@/lib/store";
import { ghs } from "@/lib/fees";
import { receiptPhoto } from "@/lib/images";
import { receiptKey, saveImageToDevice, vaultDelete, vaultGetMany, vaultPut } from "@/lib/photoVault";
import { SPIP_CATEGORIES, expectedGrant, isSpipCategory, spipCategoryName, spipEnrolment, spipEntryError, spipLedger, spipSummary, type SpipBudget, type SpipEntry, type SpipEntryInput } from "@/lib/spip";

export const Route = createFileRoute("/_authenticated/spip")({
  head: () => ({ meta: [
    { title: "SPIP & Capitation Grant — EduReport Ghana" },
    { name: "description", content: "Headteacher's Capitation Grant plan, cash book and audit-ready retirement return." },
    { property: "og:title", content: "SPIP & Capitation Grant — EduReport Ghana" },
    { property: "og:description", content: "Private Capitation Grant accounting for headteachers." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: SpipPage,
});

type Tab = "plan" | "book" | "return";
type Plan = { rate_per_learner: number; smc_chair: string; siso_name: string };
type PlanPatch = Partial<Plan>;
const today = () => format(new Date(), "yyyy-MM-dd");
const day = (d: string) => format(new Date(`${d}T00:00`), "d MMM yyyy");
const selectCls = "h-11 w-full rounded-md border border-input bg-background px-3";

function SpipPage() {
  const cloud = useCloud();
  const { school, students } = useAppData();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("plan");
  const [paper, setPaper] = useState<"A4" | "A3">("A4");
  const sid = cloud.schoolId;
  const isHead = cloud.role === "headteacher";
  const year = school.academicYear, term = school.term;
  const queryKey = ["spip", sid, year, term];

  const q = useQuery({
    queryKey,
    enabled: Boolean(sid && isHead && year && term),
    queryFn: async () => {
      if (!sid) throw new Error("Join your school first");
      const [plan, budgets, entries] = await Promise.all([
        supabase.from("spip_plans").select("rate_per_learner,smc_chair,siso_name").eq("school_id", sid).eq("academic_year", year).eq("term", term).maybeSingle(),
        supabase.from("spip_budgets").select("category,amount").eq("school_id", sid).eq("academic_year", year).eq("term", term),
        supabase.from("spip_entries").select("id,kind,entry_date,description,payee,pv_no,receipt_ref,category,amount").eq("school_id", sid).eq("academic_year", year).eq("term", term).order("entry_date").order("created_at"),
      ]);
      for (const r of [plan, budgets, entries]) if (r.error) throw new Error(r.error.message);
      const budget: SpipBudget = {};
      for (const b of budgets.data ?? []) if (isSpipCategory(b.category)) budget[b.category] = Number(b.amount);
      return {
        plan: { rate_per_learner: Number(plan.data?.rate_per_learner ?? 0), smc_chair: plan.data?.smc_chair ?? "", siso_name: plan.data?.siso_name ?? "" } as Plan,
        budget,
        entries: (entries.data ?? []).map((e) => ({ ...e, amount: Number(e.amount) })) as SpipEntry[],
      };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey });

  const enrol = useMemo(() => spipEnrolment(students), [students]);
  const summary = useMemo(() => spipSummary(q.data?.entries ?? [], q.data?.budget ?? {}), [q.data]);
  const ledger = useMemo(() => spipLedger(q.data?.entries ?? []), [q.data]);

  // Change one field at a time so a second device can never wipe the other fields of the plan.
  const savePlan = useMutation({
    mutationFn: async (patch: PlanPatch) => {
      if (!sid) throw new Error("Join your school first");
      const made = await supabase.from("spip_plans").upsert({ school_id: sid, academic_year: year, term }, { onConflict: "school_id,academic_year,term", ignoreDuplicates: true });
      if (made.error) throw new Error(made.error.message);
      const { error } = await supabase.from("spip_plans").update({ ...patch, updated_at: new Date().toISOString() }).eq("school_id", sid).eq("academic_year", year).eq("term", term);
      if (error) throw new Error(error.message);
    }, onSuccess: () => { toast.success("Saved"); void refresh(); }, onError: (e) => toast.error(e.message),
  });
  const saveBudget = useMutation({
    mutationFn: async (v: { category: string; amount: number }) => {
      if (!sid) throw new Error("Join your school first");
      const { error } = await supabase.from("spip_budgets").upsert({ school_id: sid, academic_year: year, term, category: v.category, amount: v.amount, updated_at: new Date().toISOString() }, { onConflict: "school_id,academic_year,term,category" });
      if (error) throw new Error(error.message);
    }, onSuccess: () => { toast.success("Saved"); void refresh(); }, onError: (e) => toast.error(e.message),
  });

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-background pb-16">
      <div className="no-print"><AppHeader schoolName={school.name} term={term} year={year} /></div>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <div className="no-print">
          <div className="flex items-center gap-3"><ClipboardList className="h-7 w-7 shrink-0 text-primary" /><h1 className="font-display text-2xl font-bold">SPIP &amp; Capitation Grant</h1></div>
          <p className="mt-1 text-sm text-muted-foreground">{year} · {term}. Only the headteacher sees these figures.</p>
        </div>
        {children}
      </main>
    </div>
  );

  if (!sid || !isHead) return shell(<p className="mt-6">Only the headteacher can open SPIP &amp; Capitation Grant. <Link to="/setup" search={{ class: "b4" }} className="text-primary underline">Back to School Details</Link></p>);
  if (q.isPending) return shell(<p role="status" className="py-10">Loading SPIP records…</p>);
  if (q.error) return shell(<div role="alert" className="mt-6 border-l-4 border-accent bg-muted p-4">Could not load the SPIP records. Check your internet connection and try again.</div>);
  const d = q.data;
  const expected = expectedGrant(enrol.total.total, d.plan.rate_per_learner);
  const money = (text: string) => { const n = Number(text); return text.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 10_000_000 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? n : null; };

  return shell(<>
    <div className="no-print">
      <div className="mt-4 grid grid-cols-3 gap-1 border-b border-border">
        {(["plan", "book", "return"] as Tab[]).map((t) => (
          <Button variant="ghost" key={t} onClick={() => setTab(t)} className={`h-auto min-w-0 whitespace-normal px-1 py-2 text-xs leading-tight font-semibold sm:text-sm ${tab === t ? "border-b-2 border-primary text-primary" : "text-muted-foreground"}`}>
            {t === "plan" ? "Plan & Budget" : t === "book" ? "Cash Book" : "Retirement Return"}
          </Button>
        ))}
      </div>
      <div className="my-4 grid grid-cols-3 gap-2">
        {([["Grant received", summary.received], ["Spent", summary.spent], ["Balance", summary.balance]] as const).map(([l, v]) => (
          <div key={l} className="min-w-0 rounded-md border border-border p-2.5"><p className="text-xs text-muted-foreground">{l}</p><p className={`num truncate text-base font-bold sm:text-xl ${v < 0 ? "text-destructive" : ""}`}>{ghs(v)}</p></div>
        ))}
      </div>

      {tab === "plan" && <>
        <h2 className="font-semibold">Enrolment on the school roll</h2>
        <table className="mt-2 w-full text-sm">
          <thead><tr className="border-b border-border text-left"><th className="py-1.5">Stage</th><th className="text-right">Boys</th><th className="text-right">Girls</th><th className="text-right">Total</th></tr></thead>
          <tbody>
            {enrol.rows.map((r) => <tr key={r.stage} className="border-b border-border"><td className="py-1.5">{r.stage}</td><td className="num text-right">{r.boys}</td><td className="num text-right">{r.girls}</td><td className="num text-right font-semibold">{r.total}</td></tr>)}
            <tr className="font-bold"><td className="py-1.5">Total</td><td className="num text-right">{enrol.total.boys}</td><td className="num text-right">{enrol.total.girls}</td><td className="num text-right" data-testid="spip-enrolment-total">{enrol.total.total}</td></tr>
          </tbody>
        </table>
        {enrol.total.unspecified > 0 && <p className="mt-1 text-xs text-muted-foreground">{enrol.total.unspecified} learner{enrol.total.unspecified === 1 ? " has" : "s have"} no gender in Student Details, so they are counted in the totals only.</p>}

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">Grant per learner this term (GH₵)
            <Input key={`rate-${d.plan.rate_per_learner}`} aria-label="Grant per learner" type="number" inputMode="decimal" min="0" step="0.01" className="mt-2 h-11" defaultValue={d.plan.rate_per_learner || ""} placeholder="e.g. the amount on your release letter"
              onBlur={(e) => { const n = money(e.target.value || "0"); if (n === null) { toast.error("Enter a valid amount"); return; } if (n !== d.plan.rate_per_learner) savePlan.mutate({ rate_per_learner: n }); }} />
          </label>
          <div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">Expected grant ({enrol.total.total} learners × {ghs(d.plan.rate_per_learner)})</p><p className="num text-xl font-bold" data-testid="spip-expected">{ghs(expected)}</p></div>
        </div>

        <h2 className="mt-6 font-semibold">Budget by GES spending line</h2>
        <div className="mt-2 divide-y divide-border border-y border-border">
          {summary.lines.map((l) => (
            <div key={l.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2">
              <div className="min-w-0"><p className="text-sm font-semibold">{l.label}</p><p className={`text-xs ${l.remaining < 0 ? "font-semibold text-destructive" : "text-muted-foreground"}`}>Spent {ghs(l.spent)} · {l.remaining < 0 ? `Over by ${ghs(-l.remaining)}` : `${ghs(l.remaining)} left`}</p></div>
              <Input key={`${l.key}-${l.budget}`} aria-label={`Budget for ${l.short}`} type="number" inputMode="decimal" min="0" step="0.01" className="h-11 w-28 shrink-0" defaultValue={l.budget || ""} placeholder="GH₵"
                onBlur={(e) => { const n = money(e.target.value || "0"); if (n === null) { toast.error("Enter a valid amount"); return; } if (n !== l.budget) saveBudget.mutate({ category: l.key, amount: n }); }} />
            </div>
          ))}
        </div>
        <p className={`mt-2 text-sm ${summary.planned > expected && expected > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}`}>Total planned: <b className="num">{ghs(summary.planned)}</b>{expected > 0 && (summary.planned > expected ? ` — ${ghs(summary.planned - expected)} more than the expected grant` : ` of ${ghs(expected)} expected`)}</p>
      </>}

      {tab === "book" && <CashBook sid={sid} year={year} term={term} ledger={ledger} onDone={refresh} />}

      {tab === "return" && <>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">SMC Chairperson's name
            <Input key={`smc-${d.plan.smc_chair}`} className="mt-2 h-11" maxLength={100} defaultValue={d.plan.smc_chair} onBlur={(e) => { const v = e.target.value.trim(); if (v !== d.plan.smc_chair) savePlan.mutate({ smc_chair: v }); }} />
          </label>
          <label className="text-sm font-semibold">Circuit Supervisor / SISO's name
            <Input key={`siso-${d.plan.siso_name}`} className="mt-2 h-11" maxLength={100} defaultValue={d.plan.siso_name} onBlur={(e) => { const v = e.target.value.trim(); if (v !== d.plan.siso_name) savePlan.mutate({ siso_name: v }); }} />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">Paper</span>{(["A4", "A3"] as const).map((p) => <Button key={p} size="sm" type="button" variant={paper === p ? "default" : "outline"} onClick={() => setPaper(p)}>{p} landscape</Button>)}</div>
        <Button className="mt-3 w-full sm:w-auto" onClick={() => window.print()}><Printer />Print / Save as PDF</Button>
        <p className="mt-2 text-xs text-muted-foreground">Swipe sideways to see the whole sheet. The headteacher's signature and school stamp come from School Details on this device.</p>
      </>}
    </div>

    {tab === "return" && (
      <div className="mt-4 overflow-x-auto">
        <ReturnSheets school={school} paper={paper} plan={d.plan} enrol={enrol} expected={expected} summary={summary} ledger={ledger} />
      </div>
    )}
  </>);
}

const EMPTY: SpipEntryInput = { kind: "expense", entry_date: "", description: "", payee: "", pv_no: "", receipt_ref: "", category: "", amount: "" };

function CashBook({ sid, year, term, ledger, onDone }: { sid: string; year: string; term: string; ledger: (SpipEntry & { balance: number })[]; onDone: () => void }) {
  const [form, setForm] = useState<SpipEntryInput>({ ...EMPTY, entry_date: today() });
  const [receipts, setReceipts] = useState<Map<string, string>>(new Map());
  const [viewing, setViewing] = useState<SpipEntry | null>(null);
  const ids = ledger.map((e) => e.id).join(",");
  useEffect(() => {
    let live = true;
    void vaultGetMany(ids ? ids.split(",").map(receiptKey) : []).then((m) => { if (live) setReceipts(m); });
    return () => { live = false; };
  }, [ids]);

  const add = useMutation({
    mutationFn: async () => {
      const problem = spipEntryError(form, today());
      if (problem) throw new Error(problem);
      const income = form.kind === "income";
      const { error } = await supabase.from("spip_entries").insert({
        school_id: sid, academic_year: year, term, kind: form.kind, entry_date: form.entry_date,
        description: form.description.trim().slice(0, 200), payee: form.payee.trim().slice(0, 120),
        pv_no: income ? "" : form.pv_no.trim().slice(0, 40), receipt_ref: form.receipt_ref.trim().slice(0, 40),
        category: income ? "" : form.category, amount: Number(form.amount),
      });
      if (error) throw new Error(/row-level security/i.test(error.message) ? "Only the headteacher can record SPIP entries." : "Could not save this entry. Check your internet connection and try again.");
    },
    onSuccess: () => { toast.success(form.kind === "income" ? "Grant recorded" : "Payment recorded"); setForm({ ...EMPTY, kind: form.kind, entry_date: form.entry_date }); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("spip_entries").delete().eq("id", id).eq("school_id", sid);
      if (error) throw new Error("Could not delete this entry. Check your internet connection and try again.");
      await vaultDelete(receiptKey(id));
    }, onSuccess: () => { toast.success("Entry deleted"); onDone(); }, onError: (e) => toast.error(e.message),
  });
  async function attach(id: string, file: File) {
    try {
      const image = await receiptPhoto(file);
      if (!(await vaultPut(receiptKey(id), image))) { toast.error("This browser could not keep the photo. Try again outside private browsing."); return; }
      setReceipts((m) => new Map(m).set(receiptKey(id), image));
      toast.success("Receipt photo kept on this device");
    } catch { toast.error("Could not read this picture. Try another one."); }
  }
  const set = (patch: Partial<SpipEntryInput>) => setForm((f) => ({ ...f, ...patch }));
  const income = form.kind === "income";
  const shown = viewing ? receipts.get(receiptKey(viewing.id)) : undefined;

  return <>
    <form className="rounded-lg border border-border bg-card p-3" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
      <div className="grid grid-cols-2 gap-1">
        {(["expense", "income"] as const).map((k) => <Button key={k} type="button" variant={form.kind === k ? "default" : "outline"} onClick={() => set({ kind: k })}>{k === "expense" ? "Payment made" : "Grant received"}</Button>)}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Date<Input type="date" className="mt-1 h-11" max={today()} value={form.entry_date} onChange={(e) => set({ entry_date: e.target.value })} required /></label>
        <label className="text-sm font-semibold">Amount (GH₵)<Input type="number" inputMode="decimal" min="0.01" step="0.01" className="mt-1 h-11" value={form.amount} onChange={(e) => set({ amount: e.target.value })} required /></label>
        <label className="text-sm font-semibold sm:col-span-2">{income ? "Details" : "What was paid for"}<Input className="mt-1 h-11" maxLength={200} placeholder={income ? "e.g. Capitation Grant, first tranche" : "e.g. 10 boxes of chalk"} value={form.description} onChange={(e) => set({ description: e.target.value })} required /></label>
        {!income && <>
          <label className="text-sm font-semibold">SPIP spending line<select className={`mt-1 ${selectCls}`} value={form.category} onChange={(e) => set({ category: e.target.value })} required><option value="">Choose…</option>{SPIP_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.short}</option>)}</select></label>
          <label className="text-sm font-semibold">Payee / vendor<Input className="mt-1 h-11" maxLength={120} value={form.payee} onChange={(e) => set({ payee: e.target.value })} /></label>
          <label className="text-sm font-semibold">PV number<Input className="mt-1 h-11" maxLength={40} placeholder="e.g. PV 001" value={form.pv_no} onChange={(e) => set({ pv_no: e.target.value })} required /></label>
        </>}
        <label className="text-sm font-semibold">{income ? "Reference (cheque / bank slip)" : "Receipt number"}<Input className="mt-1 h-11" maxLength={40} value={form.receipt_ref} onChange={(e) => set({ receipt_ref: e.target.value })} /></label>
      </div>
      <Button type="submit" className="mt-3 w-full sm:w-auto" disabled={add.isPending}>{add.isPending ? "Saving…" : income ? "Record grant" : "Record payment"}</Button>
    </form>

    <h2 className="mt-6 font-semibold">Cash book ({ledger.length} {ledger.length === 1 ? "entry" : "entries"})</h2>
    {ledger.length === 0 && <p className="mt-2 rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">No entries yet. Start with the grant you received.</p>}
    <div className="mt-2 space-y-2">
      {[...ledger].reverse().map((e) => { const has = receipts.has(receiptKey(e.id)); return (
        <div key={e.id} className="rounded-lg border border-border bg-card p-3" data-testid="spip-entry">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{e.description}</p>
              <p className="text-xs text-muted-foreground">{day(e.entry_date)}{e.kind === "expense" ? ` · ${spipCategoryName(e.category)}${e.pv_no ? ` · ${e.pv_no}` : ""}${e.payee ? ` · ${e.payee}` : ""}` : " · Grant received"}{e.receipt_ref ? ` · Ref ${e.receipt_ref}` : ""}</p>
            </div>
            <div className="shrink-0 text-right"><p className={`num font-bold ${e.kind === "income" ? "text-primary" : ""}`}>{e.kind === "income" ? "+" : "−"}{ghs(e.amount)}</p><p className="num text-xs text-muted-foreground">Bal {ghs(e.balance)}</p></div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {has
              ? <Button size="sm" variant="outline" onClick={() => setViewing(e)}>📎 View receipt</Button>
              : <>
                <CameraButton title="Receipt photo" className="inline-flex h-9 items-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted" onFile={(f) => attach(e.id, f)}>📷 Snap receipt</CameraButton>
                <Button asChild size="sm" variant="outline"><label>🖼 Upload<input type="file" accept="image/*" className="hidden" onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ""; if (f) void attach(e.id, f); }} /></label></Button>
              </>}
            <Button size="icon" variant="ghost" className="ml-auto text-muted-foreground hover:text-destructive" aria-label={`Delete ${e.description}`} disabled={remove.isPending} onClick={() => { if (window.confirm(`Delete "${e.description}" (${ghs(e.amount)}) from the cash book?`)) remove.mutate(e.id); }}><Trash2 /></Button>
          </div>
        </div>
      ); })}
    </div>
    <p className="mt-3 text-xs text-muted-foreground">Receipt photos stay on this device only. The figures are saved to your school's records.</p>

    <Dialog open={Boolean(viewing && shown)} onOpenChange={(o) => { if (!o) setViewing(null); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Receipt</DialogTitle><DialogDescription>{viewing?.description}</DialogDescription></DialogHeader>
        {shown && <img src={shown} alt={`Receipt for ${viewing?.description ?? "entry"}`} className="max-h-[60vh] w-full rounded-md object-contain" />}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => { if (viewing && shown) void saveImageToDevice(shown, `Receipt ${viewing.pv_no || viewing.description}`); }}>⬇ Save to gallery</Button>
          <Button variant="outline" onClick={() => { if (!viewing) return; const k = receiptKey(viewing.id); void vaultDelete(k); setReceipts((m) => { const n = new Map(m); n.delete(k); return n; }); setViewing(null); }}>Remove photo</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}

function ReturnSheets({ school, paper, plan, enrol, expected, summary, ledger }: {
  school: School; paper: "A4" | "A3"; plan: Plan; enrol: ReturnType<typeof spipEnrolment>; expected: number;
  summary: ReturnType<typeof spipSummary>; ledger: (SpipEntry & { balance: number })[];
}) {
  const cls = `spip-page ${paper === "A3" ? "spip-a3" : ""}`;
  const heading = (title: string) => (
    <div className="text-center">
      <p className="text-[1.25em] font-bold uppercase">{school.name || "School"}</p>
      <p className="text-[0.85em]">GHANA EDUCATION SERVICE{school.district ? ` · ${school.district}` : ""}{school.region ? ` · ${school.region}` : ""}{school.emisCode ? ` · EMIS ${school.emisCode}` : ""}</p>
      <p className="mt-[1mm] font-bold uppercase">{title}</p>
      <p className="text-[0.85em] font-semibold">{school.academicYear} · {school.term}</p>
    </div>
  );
  return <>
    <section className={cls}>
      {heading("School Performance Improvement Plan (SPIP) — Capitation Grant Retirement Return")}
      <div className="mt-[4mm] grid grid-cols-2 gap-[6mm]">
        <table className="spip-table">
          <thead><tr><th>Enrolment</th><th className="spip-num">Boys</th><th className="spip-num">Girls</th><th className="spip-num">Total</th></tr></thead>
          <tbody>
            {enrol.rows.map((r) => <tr key={r.stage}><td>{r.stage}</td><td className="spip-num">{r.boys}</td><td className="spip-num">{r.girls}</td><td className="spip-num">{r.total}</td></tr>)}
            <tr className="font-bold"><td>Total</td><td className="spip-num">{enrol.total.boys}</td><td className="spip-num">{enrol.total.girls}</td><td className="spip-num">{enrol.total.total}</td></tr>
          </tbody>
        </table>
        <table className="spip-table">
          <thead><tr><th>Grant summary</th><th className="spip-num">GH₵</th></tr></thead>
          <tbody>
            <tr><td>Expected grant ({enrol.total.total} learners × {ghs(plan.rate_per_learner)})</td><td className="spip-num">{ghs(expected)}</td></tr>
            <tr><td>Total grant received</td><td className="spip-num">{ghs(summary.received)}</td></tr>
            <tr><td>Total expended</td><td className="spip-num">{ghs(summary.spent)}</td></tr>
            <tr className="font-bold"><td>Balance in hand</td><td className="spip-num">{ghs(summary.balance)}</td></tr>
          </tbody>
        </table>
      </div>
      <table className="spip-table mt-[4mm]">
        <thead><tr><th>SPIP spending line</th><th className="spip-num">Budget</th><th className="spip-num">Expended</th><th className="spip-num">Balance</th><th className="spip-num">% used</th></tr></thead>
        <tbody>
          {summary.lines.map((l) => <tr key={l.key}><td>{l.label}</td><td className="spip-num">{ghs(l.budget)}</td><td className="spip-num">{ghs(l.spent)}</td><td className="spip-num">{ghs(l.remaining)}</td><td className="spip-num">{l.budget > 0 ? `${Math.round((l.spent / l.budget) * 100)}%` : "—"}</td></tr>)}
          <tr className="font-bold"><td>Total</td><td className="spip-num">{ghs(summary.planned)}</td><td className="spip-num">{ghs(summary.spent)}</td><td className="spip-num">{ghs(summary.planned - summary.spent)}</td><td className="spip-num">{summary.planned > 0 ? `${Math.round((summary.spent / summary.planned) * 100)}%` : "—"}</td></tr>
        </tbody>
      </table>
      <div className="spip-sign mt-[5mm]">
        <div>
          <p className="font-bold">Prepared by: Headteacher</p>
          <div className="flex h-[16mm] items-end gap-[3mm]">
            {school.signature && <img src={school.signature} alt="Headteacher signature" className="max-h-[15mm] max-w-[45%] object-contain" />}
            {school.stamp && <img src={school.stamp} alt="School stamp" className="max-h-[16mm] max-w-[45%] object-contain" />}
          </div>
          <p className="spip-line">Name: {school.headTeacher || "…………………………………"}<br />Signature, date &amp; school stamp</p>
        </div>
        <div>
          <p className="font-bold">Approved by: SMC Chairperson</p>
          <p className="spip-line">Name: {plan.smc_chair || "…………………………………"}<br />Signature &amp; date</p>
        </div>
        <div>
          <p className="font-bold">Verified by: Circuit Supervisor / SISO</p>
          <p className="text-[0.85em]">I have examined the cash book, vouchers and receipts and found this return in order.</p>
          <div className="spip-stampbox">Official stamp</div>
          <p className="spip-line">Name: {plan.siso_name || "…………………………………"}<br />Signature &amp; date</p>
        </div>
      </div>
    </section>

    <section className={cls}>
      {heading("Capitation Grant Cash Book & Payment Voucher Ledger")}
      <table className="spip-table mt-[4mm]">
        <thead><tr><th>Date</th><th>PV No.</th><th>Description</th><th>Payee / Vendor</th><th>Category</th><th>Receipt Ref.</th><th className="spip-num">Received</th><th className="spip-num">Paid</th><th className="spip-num">Balance</th></tr></thead>
        <tbody>
          {ledger.length === 0 && <tr><td colSpan={9} className="text-center">No entries recorded for this term.</td></tr>}
          {ledger.map((e) => (
            <tr key={e.id}><td className="whitespace-nowrap">{day(e.entry_date)}</td><td>{e.pv_no}</td><td>{e.description}</td><td>{e.payee}</td><td>{e.kind === "income" ? "Grant received" : spipCategoryName(e.category)}</td><td>{e.receipt_ref}</td>
              <td className="spip-num">{e.kind === "income" ? ghs(e.amount) : ""}</td><td className="spip-num">{e.kind === "expense" ? ghs(e.amount) : ""}</td><td className="spip-num">{ghs(e.balance)}</td></tr>
          ))}
          {ledger.length > 0 && <tr className="font-bold"><td colSpan={6}>Totals</td><td className="spip-num">{ghs(summary.received)}</td><td className="spip-num">{ghs(summary.spent)}</td><td className="spip-num">{ghs(summary.balance)}</td></tr>}
        </tbody>
      </table>
    </section>
  </>;
}
