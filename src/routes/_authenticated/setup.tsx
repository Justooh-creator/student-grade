import { PioneerBadge } from "@/components/PioneerBadge";
import { CameraButton } from "@/components/CameraCapture";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import { validateClassSearch } from "@/lib/classSearch";
import { normalizeStudent, updateData, useAppData } from "@/lib/store";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "@/lib/auth";
import { loadSchool, useCloud } from "@/lib/cloud";
import { pendingCount, queueKey, readQueue } from "@/lib/syncQueue";
import { readSchoolQueue, schoolPendingCount, schoolQueueKey } from "@/lib/schoolSync";
import { closedTermLabel, isTermClosed, switchTermLocal, termKey } from "@/lib/terms";
import { ReopenPicker } from "@/components/DatePicker";
import { gesDateHints } from "@/lib/gesCalendar";
import { useState } from "react";
import { format, parse, isValid } from "date-fns";
import { CalendarIcon, Lock } from "lucide-react";
import { canEditSchoolDetails } from "@/lib/schoolAccess";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { extractSignature } from "@/lib/images";
import { GHANA_REGIONS, REGION_NAMES } from "@/lib/ghana";
import { PromotionRollover } from "@/components/PromotionRollover";
import { ConnectSchoolCard } from "@/components/ConnectSchoolCard";
import { baseClassId, classStream, STREAM_LETTERS, type ClassId } from "@/lib/ges";

function shrinkImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 240 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/png"));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const Route = createFileRoute("/_authenticated/setup")({
  validateSearch: validateClassSearch,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "School Setup — SBA Report Cards" },
      {
        name: "description",
        content:
          "Set school name, address, term, academic year, attendance days and signatories printed on every GES report card.",
      },
      { property: "og:title", content: "School Setup — SBA Report Cards" },
      {
        property: "og:description",
        content: "School and term details that appear on every printed A4 report card.",
      },
    ],
  }),
  component: SetupPage,
});

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  maxLength,
  inputMode,
  pattern,
  locked = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: "text" | "tel" | "email";
  maxLength?: number;
  inputMode?: "numeric" | "decimal" | "tel" | "text";
  pattern?: string;
  locked?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
        {label}
        {locked && <Lock aria-label="Managed by Headteacher" className="ml-1 inline size-3.5 text-muted-foreground" />}
      </span>
      <input
        type={type}
        disabled={locked}
        inputMode={inputMode ?? (type === "tel" ? "tel" : undefined)}
        pattern={pattern}
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
      />
    </label>
  );
}

const ACADEMIC_YEARS = Array.from({ length: 8 }, (_, i) => {
  const start = 2024 + i;
  return `${start}/${start + 1}`;
});

const schoolKeyFor = schoolQueueKey;

function SetupPage() {
  const { school, setSchool, students, updateStudent } = useAppData();
  const ges = gesDateHints(school.academicYear, school.term);
  const search = Route.useSearch();
  const { user } = useUser();
  const cloud = useCloud();
  const [switchingTerm, setSwitchingTerm] = useState(false);
  const termClosed = isTermClosed(school);
  /** Connected class teachers see school-wide details read-only; pictures stay editable on their own device. */
  const locked = !canEditSchoolDetails(cloud);
  const inSchoolTeacher = locked && !!cloud.schoolId;

  /** Changing term or year stores the current term's records and opens the chosen term's own forms. */
  async function changeTerm(term: string, year: string) {
    if (!term || !year || switchingTerm) return;
    const from = termKey(school.academicYear, school.term);
    const to = termKey(year, term);
    if (from === to) return;
    if (cloud.schoolId && cloud.role !== "headteacher") { toast.error("Only the headteacher can change the term or academic year."); return; }
    if (!cloud.schoolId && cloud.status !== "no-school" && cloud.status !== "signed-out") { toast.error("Connect to the internet to change the term."); return; }
    if (cloud.schoolId && user) {
      if (cloud.status === "offline" || (typeof navigator !== "undefined" && !navigator.onLine)) { toast.error("Connect to the internet to change the term for the whole school."); return; }
      if (pendingCount(readQueue(queueKey(user.id, cloud.schoolId))) > 0 || schoolPendingCount(readSchoolQueue(schoolKeyFor(user.id, cloud.schoolId))) > 0) {
        toast.error("Your latest changes are still saving. Wait a moment, then change the term again."); return;
      }
    }
    if (!window.confirm(`Switch from ${from} to ${to}?\n\n${from} records are kept safely and can be viewed again by switching back. ${to} opens with its own marks, remarks, attendance and fees. Learner names and details stay the same.`)) return;
    if (!cloud.schoolId || !user) {
      updateData((cur) => { const next = switchTermLocal(cur, term, year); return { ...next, students: next.students.map(normalizeStudent) }; });
      toast.success(`${to} is now open.`);
      return;
    }
    setSwitchingTerm(true);
    try {
      const { error } = await supabase.rpc("switch_school_term", { _school: cloud.schoolId, _term: term, _year: year });
      if (error) { toast.error(error.message); return; }
      await loadSchool(user.id);
      toast.success(`${to} is now open for the whole school.`);
    } catch {
      toast.error("Could not change the term. Check your internet and try again.");
    } finally { setSwitchingTerm(false); }
  }

  return (
    <div className="min-h-screen bg-background pb-16">
      <AppHeader schoolName={school.name} term={school.term} year={school.academicYear} activeClass={search.class} />
      <main className="mx-auto max-w-3xl px-4">
        <ConnectSchoolCard />
        <section className="mt-6 rounded-xl border border-border bg-card p-4 sm:p-6">
          <h1 className="text-lg font-bold">School and term details</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Saved on this device and printed on every report card.
          </p>
          {inSchoolTeacher && (
            <p role="note" className="mt-3 flex items-start gap-2 rounded-md border border-primary/30 bg-primary/10 p-3 text-sm">
              <Lock className="mt-0.5 size-4 shrink-0 text-primary" />
              <span><b>Managed by Headteacher.</b> Only your headteacher can change the school details below. You can still add the school logo, stamp and signatures on this device.</span>
            </p>
          )}
          <PioneerBadge />
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Field
              locked={locked}
              label="School name"
              value={school.name}
              onChange={(v) => setSchool({ name: v })}
              placeholder="e.g. Adukrom Basic School"
            />
            <Field
              locked={locked}
              label="Address"
              value={school.address}
              onChange={(v) => setSchool({ address: v })}
              placeholder="P.O. Box 12, Koforidua"
            />
            <Field
              locked={locked}
              label="School contact / Headteacher phone (optional)"
              value={school.contactPhone ?? ""}
              onChange={(v) => setSchool({ contactPhone: v })}
              type="tel"
              maxLength={60}
              placeholder="Enter the school's contact number"
            />
            <Field
              locked={locked}
              label="School email address (optional)"
              value={school.contactEmail ?? ""}
              onChange={(v) => setSchool({ contactEmail: v })}
              type="email"
              maxLength={120}
              placeholder="e.g. info@school.edu.gh"
            />
            <Field
              locked={locked}
              label="School motto"
              value={school.motto ?? ""}
              onChange={(v) => setSchool({ motto: v })}
              placeholder="e.g. Knowledge and Discipline"
            />
            <Field
              locked={locked}
              label="School code"
              value={school.emisCode ?? ""}
              onChange={(v) => setSchool({ emisCode: v })}
              placeholder="School code"
            />
            <label className="block">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                Class streams
              </span>
              <select
                value={String(school.streams ?? 1)}
                disabled={locked}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  const cur = school.streams ?? 1;
                  if (next === cur) return;
                  if (next < cur) {
                    const extra = students.filter((s) => {
                      const st = classStream(s.classId);
                      return st && STREAM_LETTERS.indexOf(st) >= next;
                    });
                    if (extra.length) {
                      alert(`Move or remove the ${extra.length} learner(s) in the streams you are turning off first.`);
                      return;
                    }
                  }
                  // Re-label existing learners so nobody disappears from their class.
                  for (const s of students) {
                    const base = baseClassId(s.classId);
                    const st = classStream(s.classId);
                    if (next === 1 && st) updateStudent(s.id, { classId: base });
                    else if (next > 1 && !st) updateStudent(s.id, { classId: `${base}a` as ClassId });
                  }
                  setSchool({ streams: next });
                }}
                className="mt-1 h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              >
                <option value="1">Single class per level</option>
                <option value="2">2 streams (A &amp; B)</option>
                <option value="3">3 streams (A, B &amp; C)</option>
              </select>
              <span className="mt-1 block text-xs text-muted-foreground">
                Each stream has its own register, marks, positions and reports. Existing learners move to stream A.
              </span>
            </label>
            <label className="block">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                Region
              </span>
              <select
                value={school.region}
                disabled={locked}
                onChange={(e) => setSchool({ region: e.target.value, district: "" })}
                className="mt-1 h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              >
                <option value="">Select region</option>
                {REGION_NAMES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                District
              </span>
              <select
                value={school.district}
                disabled={locked || !school.region}
                onChange={(e) => setSchool({ district: e.target.value })}
                className="mt-1 h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              >
                <option value="">{school.region ? "Select district" : "Choose a region first"}</option>
                {(GHANA_REGIONS[school.region] ?? []).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </label>
            <div className="sm:col-span-2">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                School logo
              </span>
              <div className="mt-1 flex items-center gap-3">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-md border border-dashed border-border bg-background">
                  {school.logo ? (
                    <img src={school.logo} alt="School logo" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-[12px] text-muted-foreground">No logo</span>
                  )}
                </div>
                <label className="cursor-pointer rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted">
                  Upload logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setSchool({ logo: await shrinkImage(f) });
                    }}
                  />
                </label>
                {school.logo && (
                  <button onClick={() => setSchool({ logo: "" })} className="text-xs text-muted-foreground hover:text-destructive">
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div className="sm:col-span-2">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                Head teacher signature
              </span>
              <p className="text-[13px] text-muted-foreground">Sign on plain white paper with a dark pen, then take a photo. Only the pen marks are kept.</p>
              <div className="mt-1 flex h-16 w-full max-w-[240px] items-center justify-center overflow-hidden rounded-md border border-dashed border-border bg-background">
                {school.signature ? <img src={school.signature} alt="Head teacher signature" className="max-h-full max-w-full object-contain" /> : <span className="text-[12px] text-muted-foreground">No signature</span>}
              </div>
              <div className="mt-2 grid max-w-[420px] grid-cols-2 gap-2">
                <CameraButton className="cursor-pointer rounded-md bg-primary px-2 py-2 text-center text-xs font-bold text-primary-foreground hover:opacity-90" onFile={async (f) => { setSchool({ signature: await extractSignature(f) }); }}>
                  Snap with camera
                </CameraButton>
                <label className="cursor-pointer rounded-md border border-border px-2 py-2 text-center text-xs font-bold hover:bg-muted">
                  Upload image
                  <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setSchool({ signature: await extractSignature(f) }); }} />
                </label>
              </div>
              {school.signature && <button onClick={() => setSchool({ signature: "" })} className="mt-1 text-xs text-muted-foreground hover:text-destructive">Remove</button>}
            </div>
            <div className="sm:col-span-2">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                School stamp
              </span>
              <p className="text-[13px] text-muted-foreground">Photograph the school stamp on white paper. Only the ink is kept — it prints between the two signatures.</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <div className="flex h-16 w-24 items-center justify-center overflow-hidden rounded-md border border-dashed border-border bg-background">
                  {school.stamp ? <img src={school.stamp} alt="School stamp" className="max-h-full max-w-full object-contain" /> : <span className="text-[12px] text-muted-foreground">No stamp</span>}
                </div>
                <CameraButton className="cursor-pointer rounded-md bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:opacity-90" onFile={async (f) => { setSchool({ stamp: await extractSignature(f) }); }}>
                  Snap with camera
                </CameraButton>
                <label className="cursor-pointer rounded-md border border-border px-3 py-2 text-xs font-bold hover:bg-muted">
                  Upload image
                  <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setSchool({ stamp: await extractSignature(f) }); }} />
                </label>
                {school.stamp && <button onClick={() => setSchool({ stamp: "" })} className="text-xs text-muted-foreground hover:text-destructive">Remove</button>}
              </div>
            </div>
            <label className="block">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                Term
              </span>
              <select
                value={school.term}
                disabled={switchingTerm || locked}
                onChange={(e) => void changeTerm(e.target.value, school.academicYear)}
                className="mt-1 h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              >
                <option value="">Select term</option>
                {["Term 1", "Term 2", "Term 3"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                Academic year
              </span>
              <select
                value={school.academicYear}
                disabled={switchingTerm || locked}
                onChange={(e) => void changeTerm(school.term, e.target.value)}
                className="num mt-1 h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              >
                <option value="">Select year</option>
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-2" role="status">
              {switchingTerm ? "Changing term for the whole school…" : inSchoolTeacher ? "Your headteacher sets the term and academic year for the whole school." : termClosed ? closedTermLabel(school) : "Changing the term opens fresh marks, remarks and attendance. Earlier terms are kept and can be viewed again by switching back."}
            </p>
            <Field
              locked={locked}
              label="Head teacher"
              value={school.headTeacher}
              onChange={(v) => setSchool({ headTeacher: v })}
              placeholder="Name of head teacher"
            />
            <div className="block">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                Day school reopens
              </span>
              <ReopenPicker disabled={locked} value={school.reopeningDate} onChange={(v) => setSchool({ reopeningDate: v })} />
              {!locked && ges.reopen && school.reopeningDate !== ges.reopen && (
                <button type="button" onClick={() => setSchool({ reopeningDate: ges.reopen! })} className="mt-1 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-bold text-primary">GES: {ges.reopen}</button>
              )}
            </div>
            <div className="block">
              <span className="text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">
                Date school vacates
              </span>
              <ReopenPicker disabled={locked} placeholder="Pick vacation date" value={school.vacationDate ?? ""} onChange={(v) => setSchool({ vacationDate: v })} />
              {!locked && ges.vacate && school.vacationDate !== ges.vacate && (
                <button type="button" onClick={() => setSchool({ vacationDate: ges.vacate! })} className="mt-1 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-bold text-primary">GES: {ges.vacate}</button>
              )}
            </div>
            <Field
              locked={locked}
              label="Total attendance days"
              value={school.totalAttendance}
              onChange={(v) => setSchool({ totalAttendance: v })}
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="60"
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="num text-xs text-muted-foreground">
              {students.length} learner{students.length === 1 ? "" : "s"} recorded
            </p>
            <Link
              to="/students"
              className="flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-bold text-primary-foreground hover:opacity-90"
            >
              Go to Student Details
            </Link>
          </div>
        </section>
        {school.term === "Term 3" && <PromotionRollover year={school.academicYear} />}
      </main>
    </div>
  );
}

