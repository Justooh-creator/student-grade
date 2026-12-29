import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { ClassPicker } from "@/components/ClassPicker";
import { CAT_PARTS, GRADE_BANDS, parseScore, getClassLevel, isKg, ordinal, usesCat } from "@/lib/ges";
import { KG_RATINGS, kgProgress } from "@/lib/kgMilestones";
import { KgChecklist } from "@/components/KgChecklist";
import { classRanking, computeStudentResult } from "@/lib/results";
import { sortClassLearners } from "@/lib/register";
import { learnerOptionLabel } from "@/lib/learnerOption";
import { validateClassSearch } from "@/lib/classSearch";
import { useAppData } from "@/lib/store";
import { ClassLock, useCanEditSubject } from "@/components/ClassLock";

export const Route = createFileRoute("/_authenticated/sba-details")({
  validateSearch: validateClassSearch,
  head: () => ({
    meta: [
      { title: "SBA Details — EduReport Ghana" },
      { name: "description", content: "Rate KG progress checklists and Basic 1–9 SBA and exam marks using GES curriculum subjects." },
      { property: "og:title", content: "SBA Details — EduReport Ghana" },
      { property: "og:description", content: "GES subjects roll out automatically by class. Grades 1 to 9, printable A4 report cards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const { school, students, setCatScore, setKgLevels, updateStudent } = useAppData();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const classId = search.class ?? "b4";
  const level = getClassLevel(classId);
  const cat = usesCat(classId);
  const classStudents = useMemo(() => sortClassLearners(students.filter((s) => s.classId === classId), classId), [students, classId]);
  const ranking = useMemo(() => classRanking(students, classId), [students, classId]);
  const graded = useMemo(() => new Set(ranking.entries.filter((e) => e.result.gradedCount > 0).map((e) => e.student.id)), [ranking]);
  const selected = classStudents.find((s) => s.id === search.student) ?? classStudents[0] ?? null;
  const canSubject = useCanEditSubject(classId);
  const result = selected ? computeStudentResult(selected) : null;
  const idx = selected ? classStudents.indexOf(selected) : -1;
  // Plain "/" (app launch) waits for the first-open check so the scores page never flashes before School Details.
  const [ready, setReady] = useState(!!(search.class || search.student));
  useEffect(() => {
    if (search.class || search.student) return;
    let first = false;
    try {
      if (!sessionStorage.getItem("edureport-opened")) {
        sessionStorage.setItem("edureport-opened", "1");
        first = true;
      }
    } catch { /* storage unavailable */ }
    if (first && !school.name) navigate({ to: "/setup", replace: true });
    else setReady(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Stay where the teacher is: switching learner must not jump back up to the class picker.
  const go = (id: string) => navigate({ to: "/sba-details", search: { class: classId, student: id }, resetScroll: false });

  if (!ready) return <div className="min-h-screen bg-background" />;

  return (
    <div className="min-h-screen bg-background pb-16">
      <AppHeader schoolName={school.name} term={school.term} year={school.academicYear} activeClass={classId} />
      <main className="mx-auto max-w-5xl px-4">
        {!school.name && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3">
            <p className="text-sm">Add your school name, term and signatories so they print on every report card.</p>
            <Link to="/setup" search={{ class: classId }} className="rounded-md bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground hover:opacity-90">Open School Details</Link>
          </div>
        )}
        <ClassPicker value={classId} onChange={(c) => navigate({ to: "/sba-details", search: { class: c } })} />

        <section className="mt-5 rounded-xl border border-border bg-card p-4">
          {classStudents.length === 0 || !selected || !result ? (
            <div className="py-12 text-center">
              <p className="text-sm text-muted-foreground">No learners in {level.name} yet.</p>
              <Link to="/students" search={{ class: classId }} className="mt-3 inline-block rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Add learners in Student Details</Link>
            </div>
          ) : (
            <>
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Learner {idx + 1} of {classStudents.length}</p>
                <h2 data-testid="active-learner" className="mt-0.5 break-words text-2xl font-black leading-tight text-primary sm:text-3xl">{selected.name || "Unnamed learner"}</h2>
                <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                  <button type="button" disabled={idx <= 0} onClick={() => go(classStudents[idx - 1]!.id)} aria-label="Previous learner" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border-2 border-primary bg-card text-primary hover:bg-primary/10 disabled:border-border disabled:text-muted-foreground disabled:opacity-50">
                    <ChevronLeft className="h-7 w-7" strokeWidth={3.5} aria-hidden />
                  </button>
                  <div className="relative min-w-0">
                    <select
                      aria-label="Select learner"
                      value={selected.id}
                      onChange={(e) => go(e.target.value)}
                      className="h-12 w-full min-w-0 appearance-none truncate rounded-lg border-2 border-border bg-card pl-3 pr-11 text-base font-bold outline-hidden focus:border-primary"
                    >
                      {classStudents.map((s, i) => (
                        <option key={s.id} value={s.id}>{learnerOptionLabel({ roll: i + 1, name: s.name, admissionNo: s.admissionNo, ranked: cat, position: graded.has(s.id) ? ranking.positions.get(s.id) : null })}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-6 w-6 -translate-y-1/2 text-foreground" strokeWidth={3} aria-hidden />
                  </div>
                  <button type="button" disabled={idx >= classStudents.length - 1} onClick={() => go(classStudents[idx + 1]!.id)} aria-label="Next learner" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border-2 border-primary bg-card text-primary hover:bg-primary/10 disabled:border-border disabled:text-muted-foreground disabled:opacity-50">
                    <ChevronRight className="h-7 w-7" strokeWidth={3.5} aria-hidden />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                {!cat ? (
                  <div className="rounded-lg bg-muted px-3 py-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Rated</p>
                    <p className="num text-lg font-bold text-primary">{(() => { const p = kgProgress(selected, school.term); return `${p.rated} / ${p.rows.length}`; })()}</p>
                  </div>
                ) : (
                  <>
                  <div className="rounded-lg bg-muted px-3 py-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Average</p>
                    <p className="num text-lg font-bold text-primary">{result.average.toFixed(1)}</p>
                  </div>
                  <div className="rounded-lg bg-muted px-3 py-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Position</p>
                    <p className="num text-lg font-bold text-accent">{result.gradedCount ? ordinal(ranking.positions.get(selected.id) ?? 1) : "—"}</p>
                  </div>
                  </>
                )}
                </div>
              </div>

              <ClassLock classId={classId}>
              {cat ? (
              <div className="mt-4 overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[820px] text-sm">
                  <thead>
                    <tr className="bg-muted text-[13px] uppercase tracking-[0.1em] text-foreground">
                      <th className="px-3 py-2 text-left font-bold">Subject</th>
                      {CAT_PARTS.map((p) => (<th key={p.key} className="px-1 py-2 text-center font-bold">{p.short} /{p.max}</th>))}
                      <th className="px-1 py-2 text-center font-bold">SBA raw /100</th>
                      <th className="px-1 py-2 text-center font-bold">SBA /50</th>
                      <th className="px-1 py-2 text-center font-bold">Exam raw /100</th>
                      <th className="px-1 py-2 text-center font-bold">Exam /50</th>
                      <th className="px-1 py-2 text-center font-bold">Total /100</th>
                      <th className="px-1 py-2 text-center font-bold">Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.subjects.map((row) => {
                      const e = selected.scores?.[row.subject];
                      return (
                       <tr key={row.subject} className="border-t-2 border-border odd:bg-card even:bg-muted/70 focus-within:bg-accent/20 focus-within:[&>td:first-child]:shadow-[inset_4px_0_0_var(--accent)]">
                         <td className="px-3 py-1.5 font-bold">{row.subject}{!canSubject(row.subject) && <span className="ml-1 text-[12px] font-normal text-muted-foreground">(view only)</span>}</td>
                         {CAT_PARTS.map((p) => (
                           <td key={p.key} className="px-1 py-1.5 text-center"><ScoreInput disabled={!canSubject(row.subject)} max={p.max} value={e?.[p.key] ?? null} onChange={(v) => setCatScore(selected.id, row.subject, p.key, v)} /></td>
                         ))}
                         <td className="num px-1 py-1.5 text-center font-bold text-muted-foreground">{row.sbaRaw ?? "—"}</td>
                         <td className="num px-1 py-1.5 text-center font-bold">{row.sba ?? "—"}</td>
                         <td className="px-1 py-1.5 text-center"><ScoreInput disabled={!canSubject(row.subject)} max={100} value={e?.examRaw ?? null} onChange={(v) => setCatScore(selected.id, row.subject, "examRaw", v)} /></td>
                        <td className="num px-1 py-1.5 text-center font-bold">{row.exam ?? "—"}</td>
                        <td className="num px-1 py-1.5 text-center text-base font-extrabold text-primary">{row.total ?? "—"}</td>
                        <td className="px-2 py-1.5 text-center">
                          {row.grade ? (
                            <span className={row.grade <= 3 ? "num inline-block min-w-6 rounded bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground" : row.grade <= 6 ? "num inline-block min-w-6 rounded bg-accent px-1.5 py-0.5 text-xs font-semibold text-accent-foreground" : "num inline-block min-w-6 rounded bg-destructive px-1.5 py-0.5 text-xs font-semibold text-destructive-foreground"}>{row.grade}</span>
                          ) : (<span className="text-muted-foreground">—</span>)}
                        </td>
                      </tr>
                    );})}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-border bg-primary/10 text-sm font-bold">
                      <td className="px-3 py-2" colSpan={9}>Total marks{result.bestSix ? <> · Best Six aggregate <span className="num text-accent">{result.bestSix.subjects.length === 6 ? result.bestSix.aggregate : "—"}</span></> : null}</td>
                      <td className="num px-1 py-2 text-center">{result.totalMarks}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              ) : (
                <KgChecklist student={selected} term={school.term} onSet={(levels) => setKgLevels(selected.id, levels)} />
              )}

              {school.term === "Term 3" && (
                <label className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                  <span className="text-xs font-bold uppercase tracking-[0.12em]">Promotion (Term 3)</span>
                  <select
                    value={selected.promotion ?? "tbd"}
                    onChange={(e) => updateStudent(selected.id, { promotion: e.target.value as "promoted" | "retained" | "tbd" })}
                    className="h-10 rounded-md border border-border bg-background px-3 text-sm font-semibold"
                  >
                    <option value="promoted">Promoted</option>
                    <option value="retained">Retained</option>
                    <option value="tbd">To be decided</option>
                  </select>
                </label>
              )}
              </ClassLock>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Link to="/students" search={{ class: classId }} className="flex h-11 items-center justify-center rounded-md border border-border text-sm font-semibold hover:bg-muted">Edit student details</Link>
                <Link to="/class-report/$classId" params={{ classId }} className="flex h-11 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground hover:opacity-90">View {level.name} report cards</Link>
              </div>
            </>
          )}
        </section>

        {isKg(classId) ? (
        <section className="mt-6 rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-bold">KG rating scale</h2>
          <p className="mt-1 text-xs text-muted-foreground">KG 1–2 are rated on the term's progress checklist. No SBA/Exam marks, grades 1–9 or position.</p>
          <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {KG_RATINGS.map((r) => (
              <div key={r.code} className="rounded-md border border-border px-2 py-2 text-center">
                <p className="text-base font-bold text-primary">{r.code}</p>
                <p className="mt-0.5 text-[12px] leading-tight">{r.label}</p>
              </div>
            ))}
          </div>
        </section>
        ) : (
        <section className="mt-6 rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-bold">GES grading system</h2>
          <p className="mt-1 text-xs text-muted-foreground">Grade 1 is the highest, grade 9 the lowest.</p>
          <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-9">
            {GRADE_BANDS.map((b) => (
              <div key={b.grade} className="rounded-md border border-border px-2 py-2 text-center">
                <p className="num text-base font-semibold text-primary">{b.grade}</p>
                <p className="num text-[12px] text-muted-foreground">{b.min}–{b.max}</p>
                <p className="mt-0.5 text-[12px] leading-tight">{b.remark}</p>
              </div>
            ))}
          </div>
        </section>
        )}
      </main>
    </div>
  );
}

function ScoreInput({
  value,
  max,
  onChange,
  disabled,
}: {
  disabled?: boolean;
  value: number | null;
  max: number;
  onChange: (v: number | null) => void;
}) {
  const [invalid, setInvalid] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <>
    <input
      inputMode="decimal"
      disabled={disabled}
      value={draft ?? (value === null ? "" : String(value))}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        if (/^\d+\.$/.test(text.trim())) return; // still typing a decimal
        const r = parseScore(text, max);
        if (!r.ok) {
          // Clear the box instead of keeping the bad mark; the warning stays visible.
          setInvalid(r.message);
          setDraft("");
          if (value !== null) onChange(null);
          return;
        }
        setInvalid(null);
        onChange(r.value);
      }}
      aria-invalid={!!invalid}
      title={invalid ?? undefined}
      className={`num h-9 w-16 rounded-md border bg-background text-center text-base font-bold outline-none focus:ring-2 ${invalid ? "border-2 border-destructive focus:border-destructive focus:ring-destructive/30" : "border-border focus:border-primary focus:ring-primary/20"}`}
      placeholder="—"
    />
    {invalid && <p role="alert" className="mt-0.5 max-w-24 text-[11px] leading-tight text-destructive">{invalid}</p>}
    </>
  );
}
