import { effectiveHeadRemark, effectiveTeacherRemark, getClassLevel, isJhs, isKg, ordinal } from "./ges";
import { classRanking, computeStudentResult } from "./results";
import type { School, Student } from "./store";
import { kgProgress } from "./kgMilestones";
import { safeText } from "./safeText";
import { dobWithAge } from "./age";

/** Normalise a Ghana phone number to WhatsApp international digits (e.g. 0241234567 -> 233241234567). */
export function normalizeGhanaPhone(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0") && d.length === 10) d = "233" + d.slice(1);
  else if (d.length === 9) d = "233" + d;
  if (d.length < 11 || d.length > 15) return null;
  return d;
}

export function buildWhatsAppSummary(student: Student, students: Student[], school: School): string {
  const level = getClassLevel(student.classId);
  const result = computeStudentResult(student);
  const kg = isKg(student.classId);
  const lines: string[] = [];
  lines.push(`*${school.name || "School"}* — Terminal Report`);
  lines.push(`${school.term} · ${school.academicYear}`);
  lines.push("");
  lines.push(`Learner: *${student.name}*`);
  lines.push(`Class: ${level.name}`);
  if (student.dob) lines.push(`Date of birth: ${dobWithAge(student.dob)}`);
  if (student.attendance) lines.push(`Attendance: ${student.attendance}${school.totalAttendance ? ` / ${school.totalAttendance}` : ""}`);
  lines.push("");
  if (kg) {
    const p = kgProgress(student, school.term);
    lines.push("*Progress checklist*");
    lines.push(`Very Good: ${p.counts.VG} · Good: ${p.counts.G} · Needs Improvement: ${p.counts.NI} · Needs Special Attention: ${p.counts.NSA}`);
    const focus = p.rows.filter((r) => r.rating === "NI" || r.rating === "NSA");
    if (focus.length) {
      lines.push("Areas to practise at home:");
      for (const r of focus) lines.push(`• ${r.text}`);
    }
  } else {
    const ranking = classRanking(students, student.classId);
    const pos = ranking.positions.get(student.id);
    lines.push("*Subjects*");
    for (const s of result.subjects) {
      if (s.total == null) continue;
      lines.push(`• ${s.subject}: ${s.total}${isJhs(student.classId) && s.grade != null ? ` (Grade ${s.grade})` : ""}`);
    }
    lines.push("");
    lines.push(`Average: ${result.average.toFixed(1)}`);
    if (pos) lines.push(`Position: ${ordinal(pos)} of ${ranking.classSize}`);
    if (result.bestSix) lines.push(`Best Six aggregate: ${result.bestSix.aggregate}`);
  }
  lines.push("");
  if (student.conduct) lines.push(`Conduct: ${student.conduct}`);
  const remark = effectiveTeacherRemark(student.remark, result.average, kg);
  if (remark) lines.push(`Teacher's remark: ${remark}`);
  const headRemark = effectiveHeadRemark(student.headRemark, result.average, kg);
  if (headRemark) lines.push(`Headteacher's remark: ${headRemark}`);
  if (school.reopeningDate) lines.push(`Reopening date: ${school.reopeningDate}`);
  return lines.join("\n");
}

export function whatsAppLink(student: Student, students: Student[], school: School): string | null {
  const phone = normalizeGhanaPhone(student.parentPhone);
  if (!phone) return null;
  return `https://wa.me/${phone}?text=${encodeURIComponent(buildWhatsAppSummary(student, students, school))}`;
}

/**
 * SMS fallback with the same message, for parents whose number is not on
 * WhatsApp. Opens the phone's messaging app with the text pre-filled.
 * `sms:number?body=` works on Android and iOS.
 */
export function smsLink(student: Student, students: Student[], school: School): string | null {
  const phone = normalizeGhanaPhone(student.parentPhone);
  if (!phone) return null;
  return `sms:${phone}?body=${encodeURIComponent(buildWhatsAppSummary(student, students, school))}`;
}

export function midtermSmsLink(student: Student, school: School, note?: string): string | null {
  const phone = normalizeGhanaPhone(student.parentPhone);
  if (!phone) return null;
  return `sms:${phone}?body=${encodeURIComponent(buildMidtermSummary(student, school, note))}`;
}

/** Open an sms: link (same tab — the OS hands it to the messaging app). */
export function openSms(href: string) {
  window.location.href = href;
}

/**
 * Open a wa.me link reliably. In the Android WebView, target="_blank" opens a
 * blank white window, so there we navigate the same tab and let Android hand
 * the link to the WhatsApp app. In normal browsers we open a new tab.
 */
export function openWhatsApp(href: string) {
  const ua = navigator.userAgent || "";
  const isAndroidWebView = /Android/.test(ua) && (/; wv\)/.test(ua) || typeof (window as unknown as { AndroidBridge?: unknown }).AndroidBridge !== "undefined");
  if (isAndroidWebView) {
    window.location.href = href;
  } else {
    window.open(href, "_blank", "noopener,noreferrer");
  }
}

/** Mid-term progress check-in (free for everyone). Shows only marks entered so far. */
export function buildMidtermSummary(student: Student, school: School, note?: string): string {
  const level = getClassLevel(student.classId);
  const kg = isKg(student.classId);
  const lines: string[] = [];
  lines.push(`*${school.name || "School"}* — Mid-Term Progress Update`);
  lines.push(`${school.term} · ${school.academicYear}`);
  lines.push("");
  lines.push(`Dear Parent/Guardian, here is *${student.name}*'s progress so far in ${level.name}.`);
  if (student.attendance) lines.push(`Attendance so far: ${student.attendance}`);
  lines.push("");
  const rows: string[] = [];
  for (const [subject, sc] of Object.entries(student.scores ?? {})) {
    if (kg) continue;
    const parts: string[] = [];
    if (sc.test1 != null) parts.push(`Test 1 ${sc.test1}/20`);
    if (sc.test2 != null) parts.push(`Test 2 ${sc.test2}/20`);
    if (sc.group != null) parts.push(`Group work ${sc.group}/30`);
    if (sc.project != null) parts.push(`Project ${sc.project}/30`);
    if (parts.length) rows.push(`• ${subject}: ${parts.join(", ")}`);
  }
  if (kg) {
    const p = kgProgress(student, school.term);
    if (p.rated) rows.push(`• ${p.rated} of ${p.rows.length} checklist items rated — Very Good ${p.counts.VG}, Good ${p.counts.G}, Needs Improvement ${p.counts.NI}, Needs Special Attention ${p.counts.NSA}`);
  }
  if (rows.length) {
    lines.push(kg ? "*Progress checklist so far*" : "*Class assessments so far*");
    lines.push(...rows);
  } else {
    lines.push("Class assessments are still in progress.");
  }
  if (student.conduct) {
    lines.push("");
    lines.push(`Conduct: ${student.conduct}`);
  }
  if (note?.trim()) {
    lines.push("");
    lines.push(note.trim());
  }
  lines.push("");
  lines.push("Thank you for supporting your ward's learning. Please keep encouraging them at home.");
  return lines.join("\n");
}

export function midtermWhatsAppLink(student: Student, school: School, note?: string): string | null {
  const phone = normalizeGhanaPhone(student.parentPhone);
  if (!phone) return null;
  return `https://wa.me/${phone}?text=${encodeURIComponent(buildMidtermSummary(student, school, note))}`;
}

export interface PtaMeeting {
  title: string;
  date: string;
  time: string;
  venue: string;
  agenda: string;
}

/** Headteacher's PTA / meeting announcement for one learner's parent. */
export function buildPtaAnnouncement(student: Student, school: School, meeting: PtaMeeting): string {
  const level = getClassLevel(student.classId);
  const lines: string[] = [];
  lines.push(`*${school.name || "School"}*`);
  lines.push(`📢 *${meeting.title || "PTA Meeting"}*`);
  lines.push("");
  lines.push(`Dear Parent/Guardian of *${student.name}* (${level.name}),`);
  lines.push("");
  lines.push("You are warmly invited to attend the above meeting.");
  lines.push("");
  if (meeting.date) lines.push(`📅 Date: ${meeting.date}`);
  if (meeting.time) lines.push(`🕒 Time: ${meeting.time}`);
  if (meeting.venue) lines.push(`📍 Venue: ${meeting.venue}`);
  const agenda = safeText(meeting.agenda).trim();
  if (agenda) {
    lines.push("");
    lines.push(`Agenda: ${agenda}`);
  }
  lines.push("");
  lines.push("Your presence is very important for your ward's education. Thank you.");
  return lines.join("\n");
}

export function ptaWhatsAppLink(student: Student, school: School, meeting: PtaMeeting): string | null {
  const phone = normalizeGhanaPhone(student.parentPhone);
  if (!phone) return null;
  return `https://wa.me/${phone}?text=${encodeURIComponent(buildPtaAnnouncement(student, school, meeting))}`;
}

export function ptaSmsLink(student: Student, school: School, meeting: PtaMeeting): string | null {
  const phone = normalizeGhanaPhone(student.parentPhone);
  if (!phone) return null;
  return `sms:${phone}?body=${encodeURIComponent(buildPtaAnnouncement(student, school, meeting))}`;
}
