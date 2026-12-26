import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import {
  getClassLevel,
  nextClassName,
  ordinal,
  teacherRemarkFor,
} from "@/lib/ges";
import { classRanking, computeStudentResult } from "@/lib/results";
import { useAppData } from "@/lib/store";
import { useUser } from "@/lib/auth";
import { useLicense } from "@/lib/license";
import { ReportSheet } from "@/components/ReportSheet";
import { openSms, openWhatsApp, smsLink, whatsAppLink } from "@/lib/whatsapp";

export const Route = createFileRoute("/_authenticated/report/$studentId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Report Card — SBA Report Cards" },
      {
        name: "description",
        content: "Printable A4 GES terminal report card showing SBA, exam, totals, grades and position.",
      },
      { property: "og:title", content: "Report Card — SBA Report Cards" },
      {
        property: "og:description",
        content: "A4 GES terminal report card with KG performance levels and Basic 1–9 SBA, exam, totals and grades.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ReportPage,
});

function ReportPage() {
  const { studentId } = Route.useParams();
  const { school, students } = useAppData();
  const { user, ready: authReady } = useUser();
  const lic = useLicense(user?.id);
  const navigate = useNavigate();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const student = students.find((s) => s.id === studentId) ?? null;
  const level = student ? getClassLevel(student.classId) : null;
  const result = useMemo(() => (student ? computeStudentResult(student) : null), [student]);
  const ranking = useMemo(
    () => (student ? classRanking(students, student.classId) : null),
    [students, student],
  );

  if (!mounted) {
    return <div className="p-10 text-center text-sm text-muted-foreground">Loading report card…</div>;
  }

  if (!student || !level || !result || !ranking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-muted-foreground">This learner could not be found.</p>
        <Link to="/sba-details" className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          Back to score entry
        </Link>
      </div>
    );
  }

  const position = ranking.positions.get(student.id) ?? 1;
  const wa = whatsAppLink(student, students, school);
  const remark = student.remark?.trim() || teacherRemarkFor(result.average);

  return (
    <div className="min-h-screen bg-background pb-6">
      <AppHeader schoolName={school.name} term={school.term} year={school.academicYear} />
      <div className="no-print mx-auto my-5 max-w-4xl space-y-3 px-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <Link to="/sba-details" className="min-w-0 text-sm font-semibold text-primary hover:underline">
            ← Back to score entry
          </Link>
          <Link to="/class-report/$classId" params={{ classId: student.classId }} className="inline-flex h-10 shrink-0 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground">All class report</Link>
        </div>
        <div className="rounded-lg border border-border bg-card p-3 sm:flex sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Report card · {level.name}</p>
            <h1 data-testid="report-learner-name" className="break-words text-lg font-black leading-tight text-foreground sm:text-xl">{student.name}</h1>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-0 sm:shrink-0 sm:justify-end">
            {wa ? (() => { const waLocked = authReady && !lic.loading && !lic.canPrint; return <a href={wa} onClick={(e) => { e.preventDefault(); if (waLocked) { toast.error("WhatsApp sharing needs an active license. Tap to activate."); navigate({ to: "/school-cloud" }); return; } openWhatsApp(wa); }} title={waLocked ? "WhatsApp sharing needs an active license. Tap to activate." : undefined} className={`inline-flex h-10 items-center rounded-md border border-border bg-card px-4 text-sm font-semibold ${waLocked ? "text-muted-foreground" : "text-primary"}`}>{waLocked ? "🔒 WhatsApp locked" : "Send via WhatsApp"}</a>; })() : <p className="text-xs leading-snug text-muted-foreground">Add a parent phone number in Student Details to send this report by WhatsApp.</p>}
            {(() => { const sms = smsLink(student, students, school); if (!sms) return null; const waLocked = authReady && !lic.loading && !lic.canPrint; return <button onClick={() => { if (waLocked) { toast.error("SMS sharing needs an active license. Tap to activate."); navigate({ to: "/school-cloud" }); return; } openSms(sms); }} title={waLocked ? "SMS sharing needs an active license. Tap to activate." : "Number not on WhatsApp? Send the same summary as a text message."} className={`inline-flex h-10 items-center rounded-md border border-border bg-card px-4 text-sm font-semibold ${waLocked ? "text-muted-foreground" : "text-primary"}`}>{waLocked ? "🔒 SMS locked" : "Send via SMS"}</button>; })()}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto px-4 pb-10">
        <ReportSheet student={student} students={students} school={school} watermark={!lic.loading && !lic.canPrint} />
      </div>
    </div>
  );
}
