import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ClassPicker } from "@/components/ClassPicker";
import { LicensedExportButton, PrintButton } from "@/components/PaymentGate";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/lib/store";
import { validateClassSearch } from "@/lib/classSearch";
import { getClassLevel, isKg, isJhs } from "@/lib/ges";
import { ordinal } from "@/lib/ges";
import { buildBroadsheet, overallRankList, subjectMeritList, subjectSummary } from "@/lib/broadsheet";
import { downloadBroadsheetXlsx } from "@/lib/broadsheetExcel";
import { KG_RATINGS, kgMilestones, kgProgress } from "@/lib/kgMilestones";

export const Route = createFileRoute("/_authenticated/broadsheet")({
  validateSearch: validateClassSearch,
  head: () => ({ meta: [
    { title: "Class Broadsheet — EduReport Ghana" },
    { name: "description", content: "Class and stream master score sheets with SBA, exam marks, grades and positions." },
    { property: "og:title", content: "Class Broadsheet — EduReport Ghana" },
    { property: "og:description", content: "Private class master score sheets for Ghanaian basic schools." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: BroadsheetPage,
});

const mark = (n: number | null | undefined) => n == null ? "—" : Number(n.toFixed(1));

function BroadsheetPage() {
  const { school, students } = useAppData();
  const classId = Route.useSearch().class ?? "b4";
  const navigate = useNavigate();
  const level = getClassLevel(classId);
  const kg = isKg(classId);
  const jhs = isJhs(classId);
  const rows = buildBroadsheet(students, classId);
  const kgItems = kg ? kgMilestones(classId, school.term) : [];
  const groups = kg ? [level.subjects] : Array.from({ length: Math.ceil(level.subjects.length / 3) }, (_, i) => level.subjects.slice(i * 3, i * 3 + 3));
  const fields = ["Raw SBA /100", "SBA /50", "Raw Exam /100", "Exam /50", "Total /100", "Grade"];
  const [meritOpen, setMeritOpen] = useState(false);
  const [meritSubject, setMeritSubject] = useState(level.subjects[0] ?? "");
  useEffect(() => {
    if (!level.subjects.includes(meritSubject)) setMeritSubject(level.subjects[0] ?? "");
    if (kg) setMeritOpen(false);
  }, [classId, kg]); // eslint-disable-line react-hooks/exhaustive-deps
  const meritRows = !kg && meritSubject ? subjectMeritList(rows, meritSubject) : [];

  return <div className="min-h-screen bg-background pb-8">
    <AppHeader schoolName={school.name} term={school.term} year={school.academicYear} activeClass={classId} />
    <main className="mx-auto max-w-7xl px-4">
      <div className="no-print"><ClassPicker value={classId} onChange={(c) => navigate({ to: "/broadsheet", search: { class: c } })} />
        <div className="my-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-xl font-bold">{level.name} · {meritOpen ? "Subject Merit List" : "Class Broadsheet"}</h1><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/class-report/$classId" params={{ classId }}>Report cards</Link></Button>{!kg && rows.length > 0 && <Button type="button" variant={meritOpen ? "default" : "outline"} onClick={() => setMeritOpen((o) => !o)}>{meritOpen ? "Back to Broadsheet" : "Subject Merit List"}</Button>}{rows.length > 0 && !meritOpen && <LicensedExportButton label="Export to Excel (.xlsx)" onExport={() => downloadBroadsheetXlsx(rows, classId, school)} />}{rows.length > 0 && <PrintButton classId={classId} label={meritOpen ? "Print / Save Merit List (PDF)" : "Print / Save broadsheet as PDF (landscape)"} />}</div></div>
        {meritOpen && !kg && rows.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
            <label className="flex items-center gap-2 text-sm font-semibold">Subject:
              <select value={meritSubject} onChange={(e) => setMeritSubject(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 font-normal">
                {level.subjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <span className="text-xs text-muted-foreground">Ranked 1st to last by total score /100 (GES tie-breaking).</span>
          </div>
        )}
      </div>
      {!rows.length ? <p className="py-10 text-center text-muted-foreground">No learners in {level.name} yet.</p> : meritOpen && !kg ? (
        <div className="broadsheet-pages overflow-x-auto">
          <section className="broadsheet-page bg-paper text-foreground">
            <div className="mb-3 flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold">{school.name || "EduReport Ghana"}</h2>
                <p className="text-xs">{level.name} · {school.academicYear} · {school.term} · {rows.length} learners</p>
              </div>
              <p className="text-xs font-bold uppercase tracking-wider">Subject Merit List · {meritSubject}</p>
            </div>
            <table className="broadsheet-table subject-performance-table">
              <thead><tr><th>Position</th><th className="learner-name">Name of Learner</th><th>SBA /50</th><th>Exam /50</th><th>Total /100</th><th>Grade</th></tr></thead>
              <tbody>
                {meritRows.map((m) => (
                  <tr key={m.student.id}>
                    <td className="font-bold">{m.position != null ? ordinal(m.position) : "—"}</td>
                    <th className="learner-name">{m.student.name}</th>
                    <td>{mark(m.sba)}</td>
                    <td>{mark(m.exam)}</td>
                    <td className="font-bold">{mark(m.total)}</td>
                    <td>{m.grade ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex justify-between text-xs"><span>Class teacher: {school.classTeachers?.[classId] || "________________"}</span><span>Headteacher: {school.headTeacher || "________________"}</span></div>
          </section>
        </div>
      ) : <div className="broadsheet-pages space-y-6 overflow-x-auto">{!kg && <section className="broadsheet-page overall-rank-page bg-paper text-foreground">
        <div className="mb-3 flex items-end justify-between gap-4"><div><h2 className="font-display text-base font-bold">{school.name || "EduReport Ghana"}</h2><p className="text-xs">{level.name} · {school.academicYear} · {school.term} · {rows.length} learners</p></div><p className="text-xs font-bold uppercase tracking-wider">Overall Class Rank</p></div>
        <table className="broadsheet-table subject-performance-table overall-rank-table">
          <thead><tr><th>Overall Position</th><th className="learner-name">Name of Learner</th><th className="sm:hidden print:hidden">Total Marks</th>{level.subjects.map((subject) => <th key={subject} className="rank-subject">{subject}</th>)}<th className="hidden sm:table-cell print:table-cell">Total Marks</th></tr></thead>
          <tbody>{overallRankList(rows).map((r) => <tr key={r.student.id}><td className="font-bold">{r.position != null ? ordinal(r.position) : "—"}</td><th className="learner-name">{r.student.name}</th><td className="font-bold sm:hidden print:hidden">{mark(r.totalMarks)}</td>{level.subjects.map((subject) => <td key={subject}>{mark(r.subjectTotals[subject])}</td>)}<td className="hidden font-bold sm:table-cell print:table-cell">{mark(r.totalMarks)}</td></tr>)}</tbody>
        </table>
        <div className="mt-3 flex justify-between text-xs"><span>Class teacher: {school.classTeachers?.[classId] || "________________"}</span><span>Headteacher: {school.headTeacher || "________________"}</span></div>
      </section>}{groups.map((subjects, index) => <section className="broadsheet-page bg-paper text-foreground" key={index}>
        <div className="mb-2 flex items-end justify-between gap-4"><div><h2 className="font-display text-base font-bold">{school.name || "EduReport Ghana"}</h2><p className="text-xs">{level.name} · {school.academicYear} · {school.term} · {rows.length} learners</p></div><p className="text-xs">Master Score Sheet · {index + 1} / {groups.length}</p></div>
        {kg ? <>
          <table className="broadsheet-table"><thead><tr><th>No.</th><th className="learner-name">Learner / Admission no.</th>{kgItems.map((m) => <th key={m.key}>{m.n}</th>)}{KG_RATINGS.map((r) => <th key={r.code}>{r.code}</th>)}<th>Rated</th></tr></thead>
            <tbody>{rows.map(({ student }, i) => { const p = kgProgress(student, school.term); return <tr key={student.id}><td>{i + 1}</td><th className="learner-name">{student.name}{student.admissionNo && <span className="block font-normal">{student.admissionNo}</span>}</th>{p.rows.map((r) => <td key={r.key}>{r.rating ?? "—"}</td>)}{KG_RATINGS.map((r) => <td key={r.code}>{p.counts[r.code]}</td>)}<td>{p.rated}/{p.rows.length}</td></tr>; })}</tbody>
          </table>
          <p className="mt-2 text-xs font-bold">{KG_RATINGS.map((r) => `${r.code} – ${r.label}`).join(" · ")}</p>
          <ul className="mt-1 columns-2 gap-6 text-[7.5pt] leading-tight">{kgItems.map((m) => <li key={m.key} className="break-inside-avoid"><b>{m.n}.</b> {m.text}</li>)}</ul>
        </> : <table className="broadsheet-table"><thead><tr><th rowSpan={kg ? 1 : 2}>No.</th><th rowSpan={kg ? 1 : 2} className="learner-name">Learner / Admission no.</th>{subjects.map((subject) => <th key={subject} colSpan={kg ? 1 : 6}>{subject}</th>)}{!kg && <><th rowSpan={2}>Total</th><th rowSpan={2}>Average</th><th rowSpan={2}>Position</th>{jhs && <th rowSpan={2}>Best Six</th>}</>}</tr>{!kg && <tr>{subjects.flatMap((subject) => fields.map((field) => <th key={subject + field}>{field}</th>))}</tr>}</thead>
          <tbody>{rows.map(({ student, result, position }, i) => <tr key={student.id}><td>{i + 1}</td><th className="learner-name">{student.name}{student.admissionNo && <span className="block font-normal">{student.admissionNo}</span>}</th>{subjects.flatMap((subject) => {
            const r = result.subjects.find((s) => s.subject === subject);
            if (kg) return [<td key={subject}>{r?.level ?? "—"}</td>];
            return [r?.sbaRaw, r?.sba, r?.examRaw, r?.exam, r?.total, r?.grade].map((v, n) => <td key={subject + n}>{mark(v)}</td>);
          })}{!kg && <><td>{result.gradedCount ? mark(result.totalMarks) : "—"}</td><td>{result.gradedCount ? mark(result.average) : "—"}</td><td>{position ?? "—"}</td>{jhs && <td>{result.bestSix?.subjects.length === 6 ? result.bestSix.aggregate : "—"}</td>}</>}</tr>)}</tbody>
          <tfoot className="broadsheet-summary">{(() => { const sums = subjects.map((s) => subjectSummary(rows, s)); const tail = jhs ? 4 : 3; return <>
            <tr><th colSpan={2} className="learner-name">Highest mark</th>{sums.map((sm) => <td key={sm.subject} colSpan={6}>{sm.highest == null ? "—" : <b>{mark(sm.highest)}</b>}</td>)}<td colSpan={tail} /></tr>
            <tr><th colSpan={2} className="learner-name">Class average · Graded</th>{sums.map((sm) => <td key={sm.subject} colSpan={6}>{sm.average == null ? "—" : <><b>{mark(sm.average)}</b> · {sm.graded} of {rows.length} graded</>}</td>)}<td colSpan={tail} /></tr>
          </>; })()}</tfoot>
        </table>}
        <div className="mt-3 flex justify-between text-xs"><span>Class teacher: {school.classTeachers?.[classId] || "________________"}</span><span>Headteacher: {school.headTeacher || "________________"}</span></div>
      </section>)}{!kg && <section className="broadsheet-page bg-paper text-foreground">
        <h2 className="font-display text-base font-bold">{school.name || "EduReport Ghana"}</h2>
        <p className="mb-3 text-xs">{level.name} · {school.academicYear} · {school.term} · {rows.length} learners</p>
        <h3 className="mb-3 text-sm font-bold">Subject Summary · Top Performers</h3>
        <table className="broadsheet-table subject-performance-table">
          <colgroup><col className="w-1/4" /><col className="w-[12%]" /><col className="w-[39%]" /><col className="w-[12%]" /><col className="w-[12%]" /></colgroup>
          <thead><tr><th>Subject</th><th>Highest mark /100</th><th>Top learner(s)</th><th>Class average /100</th><th>Learners graded</th></tr></thead>
          <tbody>{level.subjects.map((subject) => { const sm = subjectSummary(rows, subject); return <tr key={subject}><th className="text-left">{subject}</th><td>{mark(sm.highest)}</td><td className="font-bold">{sm.top.join(", ") || "—"}</td><td>{mark(sm.average)}</td><td>{sm.graded} / {rows.length}</td></tr>; })}</tbody>
        </table>
        <div className="mt-3 flex justify-between text-xs"><span>Class teacher: {school.classTeachers?.[classId] || "________________"}</span><span>Headteacher: {school.headTeacher || "________________"}</span></div>
      </section>}</div>}
    </main>
  </div>;
}