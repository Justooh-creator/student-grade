import { shareApp } from "@/lib/shareApp";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { type ClassId } from "@/lib/ges";
import { useUser } from "@/lib/auth";
import { useCloud } from "@/lib/cloud";
import { useStaffNotices } from "@/lib/staffNotices";
import { useDutyRosters } from "@/lib/dutyRoster";
import { useAppData } from "@/lib/store";
import { closedTermLabel, isTermClosed } from "@/lib/terms";
import { fmt12, useLessonAlerts } from "@/lib/timetable";
import { useTabSwipe } from "@/hooks/useTabSwipe";
import { activeReportLearner } from "@/lib/reportNavigation";
import { sortClassLearners } from "@/lib/register";
import { AnnouncementBanner } from "@/components/DeveloperAnnouncements";


const tabBase = "min-w-0 flex-1 text-center leading-tight whitespace-nowrap overflow-hidden text-ellipsis border-b-2 px-0.5 py-2.5 text-[10.5px] font-semibold sm:flex-none sm:whitespace-nowrap sm:px-3 sm:text-sm";
const tabIdle = `${tabBase} border-transparent text-primary-foreground/70 hover:text-primary-foreground`;
const tabActive = `${tabBase} border-accent text-primary-foreground`;

const rowCls = (active: boolean) =>
  `group flex items-center gap-3 rounded-lg border border-l-4 px-2.5 py-2 text-left transition-colors ${
    active
      ? "is-active border-primary/50 border-l-primary bg-primary/10 shadow-sm"
      : "border-transparent hover:border-border hover:bg-muted"
  }`;

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

const ICON = {
  cloud: (
    <Svg>
      <path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.3 11.2 3.9 3.9 0 0 0 7 19h10.5Z" />
    </Svg>
  ),
  school: (
    <Svg>
      <path d="M4 10.5 12 5l8 5.5V20H4Z" />
      <path d="M9.5 20v-5h5v5" />
    </Svg>
  ),
  cap: (
    <Svg>
      <path d="M12 4 2 9l10 5 10-5-10-5Z" />
      <path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5" />
    </Svg>
  ),
  pencil: (
    <Svg>
      <path d="M4 20h4L18 10l-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </Svg>
  ),
  file: (
    <Svg>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6" />
      <path d="M9 17h5" />
    </Svg>
  ),
  chat: (
    <Svg>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-5.2A8 8 0 1 1 21 12Z" />
    </Svg>
  ),
  megaphone: (
    <Svg>
      <path d="M4 9v6h3l8 4V5L7 9H4Z" />
      <path d="M18 10a3 3 0 0 1 0 4" />
    </Svg>
  ),
  people: (
    <Svg>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <path d="M16 5.5a3 3 0 0 1 0 5.8" />
      <path d="M17.5 14.2A6 6 0 0 1 21 20" />
    </Svg>
  ),
  bulb: (
    <Svg>
      <path d="M9.5 18h5" />
      <path d="M10.5 21h3" />
      <path d="M12 3a6 6 0 0 0-3.4 10.9c.6.5.9 1.2.9 1.9V16h5v-.2c0-.7.3-1.4.9-1.9A6 6 0 0 0 12 3Z" />
    </Svg>
  ),
  user: (
    <Svg>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </Svg>
  ),
};

function RowCell({ icon, title, desc, note }: { icon: ReactNode; title: string; desc: string; note?: string | undefined }) {
  return (
    <>
      <span
        aria-hidden
        className="h-2 w-2 shrink-0 rotate-45 border border-accent/70 transition-all duration-200 group-hover:rotate-[135deg] group-hover:bg-accent/40 group-[.is-active]:border-primary group-[.is-active]:bg-primary"
      />
      <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-primary group-[.is-active]:border-primary group-[.is-active]:bg-primary group-[.is-active]:text-primary-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[15px] font-semibold leading-tight tracking-tight group-[.is-active]:text-primary">{title}</span>
        <span className="mt-0.5 block truncate text-[12.5px] leading-snug text-muted-foreground">{desc}</span>
      </span>
      {note ? (
        <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[12px] font-bold text-accent-foreground">
          {note}
        </span>
      ) : null}
    </>
  );
}

export function AppHeader({
  schoolName,
  term,
  year,
  activeClass,
}: {
  schoolName: string;
  term: string;
  year: string;
  activeClass?: ClassId | undefined;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const { user } = useUser();
  const cloud = useCloud();
  const { unread } = useStaffNotices();
  const { reminders: dutyReminders, reminderInfo } = useDutyRosters();
  const { school: appSchool, students } = useAppData();
  const search = useRouterState({ select: (s) => s.location.search });
  const { alerts: lessonAlerts, dismiss: dismissLessons } = useLessonAlerts(appSchool, cloud.schoolId ? cloud.userId : null, pathname.startsWith("/timetable"));
  const navClass = activeClass ?? "b4";
  const reportLearner = activeReportLearner(pathname, navClass, typeof search["student"] === "string" ? search["student"] : undefined, sortClassLearners(students.filter((s) => s.classId === navClass), navClass));
  const [showFb, setShowFb] = useState(false);
  useEffect(() => {
    setShowFb(localStorage.getItem("edureport-fb-banner-v1") !== "dismissed");
  }, []);
  const dismissFb = () => {
    localStorage.setItem("edureport-fb-banner-v1", "dismissed");
    setShowFb(false);
  };

  const tabs = [
    { key: "setup", label: "School Details", active: pathname.startsWith("/setup") },
    { key: "students", label: "Student Details", active: pathname.startsWith("/students") },
    { key: "sba", label: "SBA Details", active: (pathname === "/" || pathname === "/sba-details") },
    { key: "report", label: "Report", active: pathname.startsWith("/class-report") || pathname.startsWith("/report") },
  ] as const;
  useTabSwipe((tabs.find((t) => t.active)?.key ?? null) as "setup" | "students" | "sba" | "report" | null, navClass, reportLearner);

  return (
    <header className="no-print sticky top-0 z-40 border-b border-border bg-primary text-primary-foreground shadow-md">
      {/* Phones: menu + full school name, then term/year + cloud status. Wider screens: one row. */}
      <div className="mx-auto grid max-w-5xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 pt-[calc(env(safe-area-inset-top)+2rem)] sm:gap-y-0">
        <Button
          onClick={() => setOpen(true)}
          aria-label="Open quick navigation"
          className="col-start-1 row-start-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-primary-foreground/25 hover:bg-primary-foreground/10 sm:row-span-2"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
        </Button>
        <p className="col-span-2 col-start-2 row-start-1 min-w-0 font-display text-base font-bold leading-tight break-words sm:col-span-1 sm:self-end sm:truncate sm:text-lg">{schoolName || "SBA Report Cards"}</p>
        <p className="num col-span-2 col-start-1 row-start-2 min-w-0 truncate text-[11px] uppercase tracking-[0.06em] text-primary-foreground/60 sm:col-span-1 sm:col-start-2 sm:self-start sm:text-[12px] sm:tracking-[0.18em]">GES · {term} · {year}</p>
        <Link to="/school-cloud" className="col-start-3 row-start-2 shrink-0 whitespace-nowrap rounded-full border border-primary-foreground/25 px-2.5 py-1 text-[11.5px] font-bold sm:row-span-2 sm:row-start-1 sm:text-[13px]">
          {cloud.status === "synced" ? "● Cloud saved" : cloud.status === "saving" ? "○ Saving…" : cloud.status === "offline" ? "! Not saved" : cloud.status === "no-school" ? "Join school cloud" : cloud.status === "loading" ? "…" : "Offline mode"}
        </Link>
      </div>
      <AnnouncementBanner />
      {unread.length > 0 && !pathname.startsWith("/staff-meeting") && (
        <Link to="/staff-meeting" className="mx-auto mt-2 flex max-w-5xl items-center gap-2 rounded-md bg-accent px-3 py-2 text-xs font-bold text-accent-foreground">
          📣 {unread.length} new staff meeting notice{unread.length > 1 ? "s" : ""}: {unread[0]?.title} — tap to view
        </Link>
      )}
      {lessonAlerts.map((a) => (
        <Link key={a.classId + a.start} to="/timetable" onClick={() => dismissLessons([a])} className="mx-auto mt-2 flex max-w-5xl items-center gap-2 rounded-md bg-accent px-3 py-2 text-xs font-bold text-accent-foreground">
          🔔 Lesson reminder: {a.className} — {a.subject} begins at {fmt12(a.start)}{a.minutes > 0 ? ` (in ${a.minutes} min)` : " (now)"}
        </Link>
      ))}
      {dutyReminders.length > 0 && !pathname.startsWith("/duty-roster") && (
        <Link to="/duty-roster" className="mx-auto mt-2 flex max-w-5xl items-center gap-2 rounded-md bg-accent px-3 py-2 text-xs font-bold text-accent-foreground">
          {reminderInfo.bannerText}
        </Link>
      )}
      <nav className="mx-auto mt-2 flex max-w-5xl overflow-x-auto px-1 sm:px-2">
        {tabs.map((t) => {
          const cls = t.active ? tabActive : tabIdle;
          if (t.key === "setup") return <Link key={t.key} to="/setup" search={{ class: navClass }} className={cls}>{t.label}</Link>;
          if (t.key === "students") return <Link key={t.key} to="/students" search={{ class: navClass }} className={cls}>{t.label}</Link>;
          if (t.key === "sba") return <Link key={t.key} to="/sba-details" search={{ class: navClass }} className={cls}>{t.label}</Link>;
          if (reportLearner) return <Link key={t.key} to="/report/$studentId" params={{ studentId: reportLearner }} className={cls}>{t.label}</Link>;
          return <Link key={t.key} to="/class-report/$classId" params={{ classId: navClass }} className={cls}>{t.label}</Link>;
        })}
        {cloud.role === "headteacher" && (
          <Link to="/spip" className={`ml-auto hidden lg:block ${pathname.startsWith("/spip") ? tabActive : tabIdle}`}>📋 SPIP &amp; Capitation</Link>
        )}
      </nav>

      {open && (
        <div className="fixed inset-0 z-50 flex" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-foreground/40" />
          <aside
            onClick={(e) => e.stopPropagation()}
            className="relative flex h-full w-[19rem] max-w-[86vw] flex-col bg-card text-foreground shadow-2xl"
          >
            <div className="flex-1 overflow-y-auto p-4 pt-[calc(env(safe-area-inset-top)+2.5rem)]">
              <div className="flex items-center justify-between">
                <div><p className="font-display text-[11px] font-bold uppercase tracking-wide text-primary">🇬🇭 EduReport Ghana</p><p className="font-display text-sm font-bold">Quick navigation</p></div>
                <Button
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-muted"
                >
                  ✕
                </Button>
              </div>

              <nav className="mt-3 grid gap-1" onClick={() => setOpen(false)}>
                <Link to="/school-cloud" className={rowCls(pathname.startsWith("/school-cloud"))}>
                  <RowCell icon={ICON.cloud} title="School Cloud" desc="Join your school and sync records" />
                </Link>
              </nav>
              <Accordion type="single" collapsible defaultValue={pathname.startsWith("/qa-hub") || pathname.startsWith("/lesson-notes") ? "learning" : ["/staff-meeting", "/timetable", "/duty-roster", "/pta-announcement", "/attendance", "/register", "/fees", "/spip"].some((p) => pathname.startsWith(p)) ? "staff" : pathname.startsWith("/auth") || pathname.startsWith("/feedback") || pathname.startsWith("/settings") ? "account" : "records"}>
                <AccordionItem value="records">
                  <AccordionTrigger className="font-bold text-primary">📘 Academic & Reports</AccordionTrigger>
                  <AccordionContent><nav className="grid gap-1" onClick={() => setOpen(false)}>
                <Link to="/setup" search={{ class: navClass }} className={rowCls(pathname.startsWith("/setup"))}>
                  <RowCell icon={ICON.school} title="School Details" desc="Name, motto, school code, logo" />
                </Link>
                <Link to="/students" search={{ class: navClass }} className={rowCls(pathname.startsWith("/students"))}>
                  <RowCell icon={ICON.cap} title="Student Details" desc="Learners, photos, parent numbers" />
                </Link>
                <Link to="/sba-details" search={{ class: navClass }} className={rowCls((pathname === "/" || pathname === "/sba-details"))}>
                  <RowCell icon={ICON.pencil} title="SBA Details" desc="Tests, project, group, exam marks" />
                </Link>
                {reportLearner ? <Link to="/report/$studentId" params={{ studentId: reportLearner }} className={rowCls(false)}>
                  <RowCell icon={ICON.file} title="Report" desc="Preview this learner’s report card" />
                </Link> : <Link to="/class-report/$classId" params={{ classId: navClass }} className={rowCls(pathname.startsWith("/class-report") || pathname.startsWith("/report"))}>
                  <RowCell icon={ICON.file} title="Report" desc="Preview, save PDF, print class" />
                </Link>}
                <Link to="/midterm-progress" search={{ class: navClass }} className={rowCls(pathname.startsWith("/midterm-progress"))}>
                  <RowCell icon={ICON.chat} title="Mid-Term WhatsApp" desc="Progress check-in to parents" />
                </Link>
                <Link to="/broadsheet" search={{ class: navClass }} className={rowCls(pathname.startsWith("/broadsheet"))}>
                  <RowCell icon={ICON.file} title="Class Broadsheet" desc="Master marks, grades and positions" />
                </Link>
                <Link to="/certificates" className={rowCls(pathname.startsWith("/certificates"))}>
                  <RowCell icon={ICON.file} title="Awards & Certificates" desc="Certificates in A4, A3, A2 or custom sizes" />
                </Link>
                  </nav></AccordionContent>
                </AccordionItem>
                <AccordionItem value="staff">
                  <AccordionTrigger className="font-bold text-primary">🏫 School Management {unread.length + dutyReminders.length > 0 && <span className="ml-2 rounded-full bg-accent px-2 text-xs text-accent-foreground">{unread.length + dutyReminders.length} new</span>}</AccordionTrigger>
                  <AccordionContent><nav className="grid gap-1" onClick={() => setOpen(false)}>
                <Link to="/attendance" className={rowCls(pathname.startsWith("/attendance"))}>
                  <RowCell icon={ICON.people} title="Daily Attendance" desc="Daily class register and history" />
                </Link>
                <Link to="/register" className={rowCls(pathname.startsWith("/register"))}>
                  <RowCell icon={ICON.people} title="Class Register" desc="Monthly register to print, filled or blank" />
                </Link>
                {cloud.role === "headteacher" && (
                  <Link to="/fees" className={rowCls(pathname.startsWith("/fees"))}>
                    <RowCell icon={ICON.school} title="Account Office" desc="Daily fees, arrears and totals" />
                  </Link>
                )}
                {cloud.role === "headteacher" && (
                  <Link to="/spip" className={rowCls(pathname.startsWith("/spip"))}>
                    <RowCell icon={ICON.file} title="SPIP & Capitation" desc="Grant plan, cash book and returns" />
                  </Link>
                )}
                <Link to="/pta-announcement" search={{ class: navClass }} className={rowCls(pathname.startsWith("/pta-announcement"))}>
                  <RowCell icon={ICON.megaphone} title="PTA Meeting Notice" desc="Invite parents, class by class" />
                </Link>
                <Link to="/staff-meeting" className={rowCls(pathname.startsWith("/staff-meeting"))}>
                  <RowCell
                    icon={ICON.people}
                    title="Staff Meeting"
                    desc="Notices to all teachers"
                    note={unread.length > 0 ? `${unread.length} new` : undefined}
                  />
                </Link>
                <Link to="/timetable" className={rowCls(pathname.startsWith("/timetable"))}>
                  <RowCell icon={ICON.file} title="Class Timetable" desc="GES schedule, weekly & daily view" />
                </Link>
                <Link to="/duty-roster" className={rowCls(pathname.startsWith("/duty-roster"))}>
                  <RowCell
                    icon={ICON.people}
                    title="Duty Roster"
                    desc="Weekly teachers on duty"
                    note={dutyReminders.length > 0 ? `${dutyReminders.length} new` : undefined}
                  />
                </Link>
                  </nav></AccordionContent>
                </AccordionItem>
                <AccordionItem value="learning">
                  <AccordionTrigger className="font-bold text-primary">📚 Learning Tools</AccordionTrigger>
                  <AccordionContent><nav className="grid gap-1" onClick={() => setOpen(false)}>
                <Link to="/qa-hub" className={rowCls(pathname.startsWith("/qa-hub"))}>
                  <RowCell icon={ICON.bulb} title="Q&A Hub" desc="Quizzes, exam papers, marking schemes" />
                </Link>
                  </nav></AccordionContent>
                </AccordionItem>
                <AccordionItem value="account">
                  <AccordionTrigger className="font-bold text-primary">👤 Account & Support</AccordionTrigger>
                  <AccordionContent><nav className="grid gap-1" onClick={() => setOpen(false)}>
                <Link to="/feedback" className={rowCls(pathname.startsWith("/feedback"))}>
                  <RowCell icon={ICON.bulb} title="Help & Support" desc="Suggestions and support from JA EduTech Solutions" />
                </Link>
                <Link to="/help" className={rowCls(pathname.startsWith("/help"))}>
                  <RowCell icon={ICON.bulb} title="Help & FAQs" desc="Answers to common questions" />
                </Link>
                <Link to="/settings" search={{ registrationSearch: "", registrationPage: 0, registrationFilter: "all" }} className={rowCls(pathname.startsWith("/settings"))}>
                  <RowCell icon={ICON.user} title="Settings" desc="Dark mode, fingerprint, default class" />
                </Link>
                <button type="button" onClick={() => { void shareApp(); }} className={`${rowCls(false)} w-full text-left`}>
                  <RowCell icon={ICON.chat} title="📲 Share with Teachers" desc="Send EduReport to colleagues on WhatsApp" />
                </button>
                <Link to="/auth" className={rowCls(pathname.startsWith("/auth"))}>
                  <RowCell
                    icon={ICON.user}
                    title={user ? "Account" : "Sign in"}
                    desc={user ? "License, plan, password recovery" : "Sign in to sync and activate"}
                  />
                </Link>
                  </nav></AccordionContent>
                </AccordionItem>
              </Accordion>
              <footer className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-foreground">
                <p>🇬🇭 EduReport Ghana</p>
                <p>A Product of <strong className="text-foreground">JA EduTech Solutions</strong></p>
                <p>Practical digital tools for Ghanaian schools • South Tongu, Ghana</p>
                <p className="mt-1"><a href="https://wa.me/233530887628" target="_blank" rel="noreferrer" className="font-bold text-primary underline">Chat on WhatsApp</a> • <a href="mailto:support@edureportghana.com" className="break-words font-bold text-primary underline">support@edureportghana.com</a></p>
              </footer>
            </div>
          </aside>
        </div>
      )}
      {isTermClosed(appSchool) && (
        <p role="status" className="bg-accent px-4 py-1.5 text-center text-xs font-bold text-accent-foreground">{closedTermLabel(appSchool)}</p>
      )}
    </header>
  );
}
