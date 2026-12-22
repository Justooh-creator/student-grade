import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { PioneerSeal } from "@/components/PioneerBadge";
import { Button } from "@/components/ui/button";
import { useCloud } from "@/lib/cloud";
import { useAppData } from "@/lib/store";
import jaLogo from "@/assets/ja-edutech-logo.png.asset.json";

export const Route = createFileRoute("/_authenticated/pioneer-citation")({
  head: () => ({ meta: [
    { title: "Pioneer Citation — EduReport Ghana" },
    { name: "description", content: "Citation of Pioneer Leadership for schools that pioneered digital report cards with EduReport Ghana." },
    { property: "og:title", content: "Pioneer Citation — EduReport Ghana" },
    { property: "og:description", content: "Citation of Pioneer Leadership from JA EduTech Solutions." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: PioneerCitation,
});

const SHEET_PX = (297 / 25.4) * 96;

function CitationSheet({ schoolName, year, granted }: { schoolName: string; year: string; granted: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setZoom(Math.min(1, el.clientWidth / SHEET_PX));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const date = new Date(granted).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div ref={ref} className="citation-viewport mt-4">
      <div className="citation-sheet" style={{ zoom }}>
        <div className="citation-frame">
          <svg className="citation-ornaments" viewBox="0 0 1054 726" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <g id="citation-corner" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 112V14h98M24 90V24h66M14 58c28 0 44-16 44-44M24 72c36 0 48-18 48-48" />
                <path d="M36 36c0 25 27 36 36 20-20 1-28-10-20-20-10 8-21 0-20-20-16 9-5 36 20 36" />
                <path d="m85 14 9 6 9-6-9-6Z M14 85l6 9-6 9-6-9Z" fill="currentColor" stroke="none" />
              </g>
            </defs>
            <use href="#citation-corner" />
            <use href="#citation-corner" transform="translate(1054 0) scale(-1 1)" />
            <use href="#citation-corner" transform="translate(0 726) scale(1 -1)" />
            <use href="#citation-corner" transform="translate(1054 726) scale(-1 -1)" />
            <path d="M422 14h86l19 9 19-9h86M422 712h86l19-9 19 9h86" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          <img src="/icon-192.png" alt="EduReport Ghana" style={{ width: "19mm", height: "19mm", borderRadius: "3mm" }} />
          <p style={{ marginTop: "3mm", fontSize: "11pt", letterSpacing: "0.32em", fontWeight: 700, color: "var(--certificate-gold-shadow)" }}>JA EDUTECH SOLUTIONS</p>
          <h1 className="font-display" style={{ marginTop: "3mm", fontSize: "32pt", fontWeight: 800, lineHeight: 1.1, color: "var(--certificate-ribbon)" }}>Citation of Pioneer Leadership</h1>
          <p style={{ marginTop: "5mm", fontSize: "12pt", fontStyle: "italic" }}>is proudly presented to</p>
          <p className="font-display" data-testid="citation-school" style={{ marginTop: "3mm", fontSize: schoolName.length > 34 ? "22pt" : "28pt", fontWeight: 800, textTransform: "uppercase", lineHeight: 1.15, borderBottom: "0.5mm solid var(--certificate-gold)", paddingBottom: "2mm", maxWidth: "100%" }}>{schoolName}</p>
          <p style={{ marginTop: "2mm", fontSize: "13pt", fontWeight: 700, color: "var(--certificate-gold-shadow)" }}>Pioneer Partner School — {year} Academic Year</p>
          <p style={{ marginTop: "5mm", maxWidth: "215mm", fontSize: "12.5pt", lineHeight: 1.55 }}>
            In grateful recognition of the Headteacher and staff, who were among the very first schools to prepare their
            learners' School-Based Assessment and terminal report cards digitally with EduReport Ghana in Term 1 of the {year} academic year.
            Your courage to lead has opened the way for other schools. We salute you as Pioneer Digital Educators.
          </p>
          <div style={{ marginTop: "auto", width: "100%", paddingInline: "5mm", display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "end", gap: "8mm" }}>
            <div style={{ textAlign: "left", fontSize: "10.5pt" }}>
              <p style={{ fontWeight: 700 }}>{date}</p>
              <p style={{ borderTop: "0.3mm solid var(--citation-ink)", paddingTop: "1mm", width: "62mm" }}>Date issued</p>
            </div>
            <PioneerSeal className="citation-seal" />
            <div className="citation-issuer" data-testid="citation-issuer">
              <img src={jaLogo.url} alt="JA EduTech Solutions" style={{ height: "17mm", width: "auto", objectFit: "contain" }} />
              <p className="citation-issuer-name">JA EduTech Solutions</p>
              <p className="citation-issuer-caption">Issuing authority</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PioneerCitation() {
  const { school } = useAppData();
  const cloud = useCloud();
  const waiting = cloud.status === "loading" || cloud.status === "signed-out";
  return (
    <div className="min-h-screen bg-background pb-16">
      <AppHeader schoolName={school.name} term={school.term} year={school.academicYear} />
      <main className="mx-auto max-w-5xl px-4">
        <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-black">🎖️ Pioneer Citation</h1>
          {cloud.pioneer && <Button className="h-11" onClick={() => window.print()}>Print / Save as PDF (A4 landscape)</Button>}
        </div>
        {cloud.pioneer
          ? <CitationSheet schoolName={school.name || cloud.schoolName || "Our School"} year={cloud.pioneer.year} granted={cloud.pioneer.granted} />
          : <p className="no-print mt-6 text-muted-foreground">{waiting ? "Loading…" : "This citation is for Pioneer Partner Schools."} <Link to="/setup" className="font-semibold text-primary underline">Back to School Details</Link></p>}
      </main>
    </div>
  );
}
