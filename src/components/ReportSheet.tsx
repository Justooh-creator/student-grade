import { Fragment } from "react";
import {
  KG_LEVELS, getClassLevel, usesCat, nextClassName, ordinal, effectiveTeacherRemark, effectiveHeadRemark,
} from "@/lib/ges";
import { classRanking, computeStudentResult } from "@/lib/results";
import { filledFeeLines, reportSpacing, schoolHeaderClass } from "@/lib/reportLayout";
import type { School, Student } from "@/lib/store";
import { dobWithAge } from "@/lib/age";
import { KgReportSheet } from "./KgReportSheet";

export function ReportSheet(props: { student: Student; students: Student[]; school: School; watermark?: boolean }) {
  return usesCat(props.student.classId) ? <TerminalReportSheet {...props} /> : <KgReportSheet student={props.student} school={props.school} watermark={props.watermark ?? false} />;
}

function TerminalReportSheet({ student, students, school, watermark = false }: { student: Student; students: Student[]; school: School; watermark?: boolean }) {
  const level = getClassLevel(student.classId);
  const result = computeStudentResult(student);
  const ranking = classRanking(students, student.classId);
  const position = ranking.positions.get(student.id) ?? 1;
  const cat = usesCat(student.classId);
  const kg = !cat;
  const remark = effectiveTeacherRemark(student.remark, result.average, kg) || "—";
  const headRemark = effectiveHeadRemark(student.headRemark, result.average, kg) || "—";
  const feeLines = filledFeeLines(student.fees);
  const { rowPad, gap, remarkGap } = reportSpacing(feeLines.length > 0);
  return (
        <div style={{ breakAfter: "page", pageBreakAfter: "always" }} className="print-sheet sheet-a4 relative flex flex-col overflow-hidden mx-auto mb-6 border border-rule px-[11mm] py-[8mm] text-[#1b1a16] shadow-[0_20px_50px_-30px_rgba(0,0,0,0.5)]">
          {watermark && (
            <div aria-hidden className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <span className="-rotate-[35deg] whitespace-nowrap border-4 border-destructive/30 px-6 py-2 text-[20pt] font-black tracking-wider text-destructive/30">
                UNOFFICIAL PREVIEW • LICENSE REQUIRED TO PRINT
              </span>
            </div>
          )}
          <div className="relative border-b-2 border-[#1b1a16] pb-2 text-center">
            {school.logo && (
              <img src={school.logo} alt="School logo" className="absolute left-0 top-0 h-[19mm] w-[19mm] object-contain" />
            )}
            <div className="absolute right-0 top-0 flex h-[26mm] w-[22mm] items-center justify-center overflow-hidden border border-[#1b1a16]">
              {student.photo ? (
                <img src={student.photo} alt="Learner passport" className="h-full w-full object-cover" />
              ) : (
                <span className="px-1 text-[7pt] font-bold uppercase leading-tight text-[#1b1a16]/45">Affix passport photo</span>
              )}
            </div>
            <div className="mx-[25mm] min-h-[26mm]">
            <h1 className={`font-display font-bold uppercase ${schoolHeaderClass(school.name)}`}>
              {school.name || "School Name"}
            </h1>
            {school.motto?.trim() && <p className="text-[9pt] font-bold italic">“{school.motto.trim()}”</p>}
            <p className="text-[9pt] font-bold">{school.address || "School address"}</p>
            {school.contactPhone?.trim() && (
              <p className="num break-words text-[9pt] font-bold">School contact: {school.contactPhone.trim()}</p>
            )}
            {school.contactEmail?.trim() && (
              <p className="break-words text-[9pt] font-bold">Email: {school.contactEmail.trim()}</p>
            )}
            {(school.district || school.region) && (
              <p className="text-[9pt] font-bold">
                {[school.district && `${school.district} District`, school.region && `${school.region} Region`].filter(Boolean).join(" · ")}
              </p>
            )}
            <p className="num mt-1 text-[9pt] font-bold uppercase tracking-[0.18em]">
              Terminal Report — {school.term} · {school.academicYear}
            </p>
            </div>
          </div>

          <div className={`${gap} grid grid-cols-[1fr_auto] gap-x-6 gap-y-0.5 text-[9.5pt]`}>
            <p>
              <span className="font-bold text-[#1b1a16]">Name: </span>
              <span className="font-bold">{student.name}</span>
            </p>
            <div aria-hidden="true" />
            <p>
              <span className="font-bold text-[#1b1a16]">Class: </span>
              <span className="font-bold">{level.name}</span>
            </p>
            {school.term === "Term 3" ? (
              <p>
                <span className="font-bold">{student.promotion === "retained" ? "Retained in: " : "Promoted to: "}</span>
                <span className="font-bold">{student.promotion === "promoted" ? nextClassName(student.classId) : student.promotion === "retained" ? level.name : "To be decided"}</span>
              </p>
            ) : <p><span className="font-bold">Promoted to: </span><span className="font-bold">—</span></p>}
            <p>
              <span className="font-bold text-[#1b1a16]">Admission No.: </span>
              <span className="num">{student.admissionNo || "—"}</span>
            </p>
            <p>
              <span className="font-bold text-[#1b1a16]">Position in class: </span>
              <span className="num font-bold">
                {kg ? "—" : `${ordinal(position)} of ${ranking.classSize}`}
              </span>
            </p>
            <p>
              <span className="font-bold text-[#1b1a16]">Date of birth: </span>
              <span className="num font-bold">{dobWithAge(student.dob)}</span>
            </p>
            <p>
              <span className="font-bold text-[#1b1a16]">Attendance: </span>
              <span className="num">
                {student.attendance || "—"} / {school.totalAttendance || "—"} days
              </span>
            </p>
            <p>
              <span className="font-bold text-[#1b1a16]">Vacation date: </span>
              <span className="font-bold">{school.vacationDate || "—"}</span>
            </p>
            <p className="col-start-2">
              <span className="font-bold text-[#1b1a16]">Reopening date: </span>
              <span className="font-bold">{school.reopeningDate || "—"}</span>
            </p>
          </div>

          {kg ? (
          <table className={`${gap} w-full border-collapse text-[8.5pt]`}>
            <thead>
              <tr className="bg-[#1b1a16] text-white">
                <th className="border border-[#1b1a16] px-2 py-1 text-left font-bold">Learning area</th>
                <th className="border border-[#1b1a16] px-1 py-1 text-center font-bold">Level</th>
                <th className="border border-[#1b1a16] px-2 py-1 text-left font-bold">Remark</th>
              </tr>
            </thead>
            <tbody>
              {result.subjects.map((row) => (
                <tr key={row.subject}>
                  <td className={`border border-rule px-2 ${rowPad} font-bold`}>{row.subject}</td>
                  <td className={`border border-rule px-1 ${rowPad} text-center font-bold`}>{row.level ?? "—"}</td>
                  <td className={`border border-rule px-2 ${rowPad}`}>{row.remark}</td>
                </tr>
              ))}
            </tbody>
          </table>
          ) : null}
          {kg && result.physical && (
            <div className={`${gap} border border-rule px-2 py-1 text-[8.5pt]`}>
              <span className="font-bold">Physical Development (observation): </span>
              {result.physical.level} — {result.physical.descriptor}
            </div>
          )}
          {kg ? null : (
          <table className={`${gap} w-full border-collapse text-[8.5pt]`}>
            <thead>
              <tr className="bg-[#1b1a16] text-white">
                <th className="border border-[#1b1a16] px-2 py-1 text-left font-bold">Subject</th>
                <th className="border border-[#1b1a16] px-1 py-1 text-center font-bold">SBA Raw (100)</th>
                <th className="border border-[#1b1a16] px-1 py-1 text-center font-bold">SBA (50)</th>
                <th className="border border-[#1b1a16] px-1 py-1 text-center font-bold">Exam Raw (100)</th>
                <th className="border border-[#1b1a16] px-1 py-1 text-center font-bold">Exam (50)</th>
                <th className="border border-[#1b1a16] px-1 py-1 text-center font-bold">Total (100)</th>
                <th className="border border-[#1b1a16] px-1 py-1 text-center font-bold">Grade</th>
                <th className="border border-[#1b1a16] px-2 py-1 text-left font-bold">Remark</th>
              </tr>
            </thead>
            <tbody>
              {result.subjects.map((row) => (
                <tr key={row.subject}>
                  <td className={`border border-rule px-2 ${rowPad} font-bold`}>{row.subject}</td>
                  <td className={`num border border-rule px-1 ${rowPad} text-center`}>{row.sbaRaw ?? "—"}</td>
                  <td className={`num border border-rule px-1 ${rowPad} text-center`}>{row.sba ?? "—"}</td>
                  <td className={`num border border-rule px-1 ${rowPad} text-center`}>{row.examRaw ?? "—"}</td>
                  <td className={`num border border-rule px-1 ${rowPad} text-center`}>{row.exam ?? "—"}</td>
                  <td className={`num border border-rule px-1 ${rowPad} text-center font-bold`}>{row.total ?? "—"}</td>
                  <td className={`num border border-rule px-1 ${rowPad} text-center font-bold`}>{row.grade ?? "—"}</td>
                  <td className={`border border-rule px-2 ${rowPad}`}>{row.remark}</td>
                </tr>
              ))}
              <tr className="bg-[#1b1a16]/[0.06] font-bold">
                <td className="border border-rule px-2 py-0.5">Total / Aggregate</td>
                <td className="border border-rule" />
                <td className="num border border-rule px-1 py-1 text-center">
                  {Math.round(result.subjects.reduce((sum, r) => sum + (r.sba ?? 0), 0) * 10) / 10}
                </td>
                <td className="border border-rule" />
                <td className="num border border-rule px-1 py-1 text-center">
                  {Math.round(result.subjects.reduce((sum, r) => sum + (r.exam ?? 0), 0) * 10) / 10}
                </td>
                <td className="num border border-rule px-1 py-1 text-center">{result.totalMarks}</td>
                <td className="num border border-rule px-1 py-1 text-center">{result.aggregate}</td>
                <td className="num border border-rule px-2 py-0.5">Average {result.average.toFixed(1)}</td>
              </tr>
            </tbody>
          </table>
          )}

          {result.bestSix && (
            <div className={`${gap} border border-[#1b1a16] px-2 py-1 text-[8.5pt]`}>
              <p className="font-bold uppercase tracking-[0.12em]">
                Best Six aggregate: <span className="num">{result.bestSix.subjects.length === 6 ? result.bestSix.aggregate : "—"}</span>
              </p>
              <p className="mt-0.5">
                {result.bestSix.subjects.map((b) => `${b.subject} (${b.grade})`).join(" · ") || "—"}
              </p>
              <p className="mt-0.5 text-[7.5pt] font-bold text-[#1b1a16]">School-computed aggregate: English, Mathematics, Integrated Science, Social Studies + 2 best electives.</p>
            </div>
          )}

          {!kg && <div className={`${gap} grid grid-cols-3 gap-2 text-[9pt]`}>
            <div className="border border-rule px-2 py-0.5 text-center">
              <p className="text-[7.5pt] uppercase tracking-[0.12em] font-bold text-[#1b1a16]">Subjects marked</p>
              <p className="num text-[11pt] font-bold">{result.gradedCount}</p>
            </div>
            <div className="border border-rule px-2 py-0.5 text-center">
              <p className="text-[7.5pt] uppercase tracking-[0.12em] font-bold text-[#1b1a16]">Class average</p>
              <p className="num text-[11pt] font-bold">{ranking.classAverage.toFixed(1)}</p>
            </div>
            <div className="border border-rule px-2 py-0.5 text-center">
              <p className="text-[7.5pt] uppercase tracking-[0.12em] font-bold text-[#1b1a16]">Learner average</p>
              <p className="num text-[11pt] font-bold">{result.average.toFixed(1)}</p>
            </div>
          </div>}

          <div className={`${gap} ${remarkGap} text-[9pt]`}>
            <p>
              <span className="font-bold text-[#1b1a16]">Attitude / Conduct: </span>
              {student.conduct || "—"}
            </p>
            <p>
              <span className="font-bold text-[#1b1a16]">Interest: </span>
              {student.interest || "—"}
            </p>
            <p>
              <span className="font-bold text-[#1b1a16]">Class teacher's remark: </span>
              {remark}
            </p>
            <p>
              <span className="font-bold text-[#1b1a16]">Headteacher's remark: </span>
              {headRemark}
            </p>
          </div>

          {feeLines.length > 0 && (() => {
            const total = feeLines.reduce<number>((a, p) => a + (p.n ?? 0), 0);
            const cell = (label: string, value: string) => (
              <div className="border border-rule px-2 py-0.5">
                <p className="text-[7.5pt] font-bold uppercase tracking-[0.1em] text-[#1b1a16]">{label}</p>
                <p className="num font-bold">GH₵ {value.trim()}</p>
              </div>
            );
            return (
              <div className={`${gap} border border-[#1b1a16] text-[8.5pt]`}>
                <p className="border-b border-[#1b1a16] bg-[#1b1a16] px-2 py-1 text-[8pt] font-bold uppercase tracking-[0.14em] text-white">Fees / Accounts</p>
                <div className="grid grid-cols-4">
                  {feeLines.map((p, i) => <Fragment key={i}>{cell(p.label, p.value)}</Fragment>)}
                  <div className="border border-rule px-2 py-0.5">
                    <p className="text-[7.5pt] font-bold uppercase tracking-[0.1em] text-[#1b1a16]">Total</p>
                    <p className="num font-bold">GH₵ {total.toFixed(2).replace(/\.00$/, "")}</p>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="mt-auto flex items-end justify-between gap-4 pt-4 text-[8.5pt]">
            <div className="w-[60mm] text-left">
              <div className="flex h-[13mm] items-end justify-center">
                {school.classTeacherSignatures?.[student.classId] && (
                  <img src={school.classTeacherSignatures[student.classId]} alt="Class teacher signature" className="max-h-[13mm] max-w-[55mm] object-contain" />
                )}
              </div>
              <div className="border-t border-[#1b1a16] pt-1 font-bold">
                Class Teacher — {school.classTeachers?.[student.classId]?.trim() || school.classTeacher || "—"}
              </div>
            </div>
            <div className="flex flex-1 items-end justify-center">
              {school.stamp && <img src={school.stamp} alt="School stamp" className="max-h-[16mm] max-w-[34mm] object-contain" />}
            </div>
            <div className="w-[60mm] text-center">
              <div className="flex h-[13mm] items-end justify-center">
                {school.signature && <img src={school.signature} alt="Head teacher signature" className="max-h-[13mm] max-w-[55mm] object-contain" />}
              </div>
              <div className="border-t border-[#1b1a16] pt-1 font-bold">
                Head Teacher{school.headTeacher ? ` — ${school.headTeacher}` : ""}
              </div>
            </div>
          </div>

          <p className="num mt-2 text-center text-[7pt] uppercase tracking-[0.16em] text-[#1b1a16]/45">
            {kg
              ? `KG continuous assessment · ${KG_LEVELS.map((l) => `${l.level} (${l.code})`).join(" · ")} · No numerical grade or aggregate`
              : `Grading: 1 (80–100) highest · 9 (0–39) lowest · SBA 50 + Exam 50 = 100`}
          </p>
        </div>
  );
}
