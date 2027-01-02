import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ReportSheet } from "@/components/ReportSheet";
import { PairedReportPages } from "@/components/PairedReportPages";
import { REPORT_LAYOUT_KEY, readReportLayout } from "@/lib/reportPages";
import { PrintButton } from "@/components/PaymentGate";
import { ClassTransfer } from "@/components/ClassTransfer";
import { ClassWhatsAppShare } from "@/components/ClassWhatsAppShare";
import { getClassLevel, type ClassId } from "@/lib/ges";
import { sortClassLearners } from "@/lib/register";
import { useAppData } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { useUser } from "@/lib/auth";
import { useLicense } from "@/lib/license";
import { ScrollJump } from "@/components/ScrollJump";

export const Route = createFileRoute("/_authenticated/class-report/$classId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Class Report Cards — SBA Report Cards" },
      { name: "description", content: "Print or save every learner's A4 report card in a class at once." },
      { property: "og:title", content: "Class Report Cards — SBA Report Cards" },
      { property: "og:description", content: "All A4 GES report cards for one class in a single PDF." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ClassReportPage,
});

function ClassReportPage() {
  const { classId } = Route.useParams();
  const { school, students } = useAppData();
  const { user } = useUser();
  const lic = useLicense(user?.id);
  const [mounted, setMounted] = useState(false);
  const [perPage, setPerPageState] = useState<1 | 2>(1);
  const [pairActual, setPairActual] = useState(false);
  const [mobileFit, setMobileFit] = useState(false);
  const [singleScale, setSingleScale] = useState(1);
  const singleWrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The last chosen layout is remembered on this device; printing rules are unaffected.
    try { setPerPageState(readReportLayout(localStorage.getItem(REPORT_LAYOUT_KEY))); } catch { /* storage unavailable */ }
    setMounted(true);
  }, []);
  const setPerPage = (value: 1 | 2) => {
    setPerPageState(value);
    try { localStorage.setItem(REPORT_LAYOUT_KEY, String(value)); } catch { /* storage unavailable */ }
  };
  useEffect(() => {
    if (!mobileFit || perPage !== 1) return;
    const el = singleWrap.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSingleScale(Math.min(1, entry.contentRect.width / (210 * 96 / 25.4)));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [mobileFit, perPage, mounted]);
  const level = getClassLevel(classId as ClassId);
  const list = sortClassLearners(students.filter((s) => s.classId === classId), classId);

  if (!mounted) return <div className="p-10 text-center text-sm text-muted-foreground">Loading report cards…</div>;

  return (
    <div className="min-h-screen bg-background pb-6">
      <AppHeader schoolName={school.name} term={school.term} year={school.academicYear} activeClass={classId as ClassId} />
      <div className="no-print mx-auto my-5 flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4">
        <Link to="/sba-details" search={{ class: classId as ClassId }} className="text-sm font-semibold text-primary hover:underline">
          ← Back to score entry
        </Link>
        <p className="text-sm font-semibold">{level?.name} · {list.length} report card(s)</p>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto [&>*]:shrink-0 max-sm:[&_button]:h-9 max-sm:[&_button]:px-2.5 max-sm:[&_button]:text-xs max-sm:[&_a]:h-9 max-sm:[&_a]:px-2.5 max-sm:[&_a]:text-xs">
          <ClassTransfer classId={classId} className={level.name} />
          <Button asChild variant="outline"><Link to="/broadsheet" search={{ class: classId as ClassId }}>Class Broadsheet</Link></Button>
          {list.length > 0 && <PrintButton classId={classId} reportCards />}
          <ClassWhatsAppShare classId={classId} className={level.name} />
        </div>
      </div>
      <div className="no-print mx-auto mb-5 max-w-4xl px-4">
        <fieldset className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
          <legend className="px-1 text-sm font-bold">Report layout</legend>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <label className="flex items-center gap-2 text-sm font-semibold"><input type="radio" name="report-layout" checked={perPage === 1} onChange={() => setPerPage(1)} />1 per A4</label>
            <label className="flex items-center gap-2 text-sm font-semibold"><input type="radio" name="report-layout" checked={perPage === 2} onChange={() => setPerPage(2)} />2 per A4</label>
            {perPage === 1 ? (
              <Button type="button" size="sm" variant={mobileFit ? "default" : "outline"} aria-pressed={mobileFit} className="sm:hidden" onClick={() => setMobileFit((v) => !v)}>
                {mobileFit ? "Actual size" : "Fit to phone"}
              </Button>
            ) : (
              <Button type="button" size="sm" variant={pairActual ? "default" : "outline"} aria-pressed={pairActual} className="sm:hidden" onClick={() => setPairActual((v) => !v)}>
                {pairActual ? "Fit to phone" : "Actual size"}
              </Button>
            )}
          </div>
          <p className="w-full text-xs text-muted-foreground">{perPage === 2 ? "A4 landscape · two complete reports side by side · dashed cut line. Print at 100% / Actual size, without headers and footers." : "A4 portrait · one full-size report per sheet."}</p>
        </fieldset>
      </div>
      <ScrollJump firstId={list[0] && `report-${list[0].id}`} lastId={list.at(-1) && `report-${list.at(-1)!.id}`} />
      <div className={`class-report-content px-4 pb-10 ${perPage === 1 && mobileFit ? "overflow-x-hidden sm:overflow-x-auto" : "overflow-x-auto"}`}>
        {list.length === 0 && <p className="text-center text-sm text-muted-foreground">No learners in this class yet.</p>}
        {perPage === 2 ? <PairedReportPages actualSize={pairActual} learners={list} students={students} school={school} watermark={!lic.loading && !lic.canPrint} /> : (
          <div ref={singleWrap} className={mobileFit ? "report-single-fit" : undefined} style={mobileFit ? ({ "--report-single-scale": singleScale } as CSSProperties) : undefined}>
            {list.map((s) => (
              <div key={s.id} id={`report-${s.id}`} className={mobileFit ? "report-single-fit-item scroll-mt-24" : "scroll-mt-24"}>
                <div className={mobileFit ? "report-single-fit-sheet" : undefined}>
                  <ReportSheet student={s} students={students} school={school} watermark={!lic.loading && !lic.canPrint} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
