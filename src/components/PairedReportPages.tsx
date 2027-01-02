import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ReportSheet } from "@/components/ReportSheet";
import { pairReports } from "@/lib/reportPages";
import type { School, Student } from "@/lib/store";

/** Scale the whole unchanged A4 card, not its individual sections. Licensing stays with PrintButton. */
export function PairedReportPages({ learners, students, school, watermark, actualSize = false }: { learners: Student[]; students: Student[]; school: School; watermark: boolean; actualSize?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(Math.min(1, entry.contentRect.width / (297 * 96 / 25.4)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={container} className="report-pairs" style={{ "--report-preview-scale": actualSize ? 1 : scale } as CSSProperties}>
    {pairReports(learners).map((pair) => <section key={pair[0]?.id} className="report-pair-preview" aria-label="Paired A4 report sheet">
      <div className="report-pair-sheet">
        {pair.map((student) => <div key={student.id} id={`report-${student.id}`} className="report-pair-slot scroll-mt-24">
          <div className="report-pair-card"><ReportSheet student={student} students={students} school={school} watermark={watermark} /></div>
        </div>)}
        <div className="report-cut-line" aria-hidden />
      </div>
    </section>)}
  </div>;
}
