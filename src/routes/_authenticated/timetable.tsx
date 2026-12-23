import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Plus } from "lucide-react";
import { useAppData } from "@/lib/store";
import { useCloud } from "@/lib/cloud";
import { CLASS_LEVELS, getClassLevel, schoolClassIds, type ClassId } from "@/lib/ges";
import { CUSTOM_PERIOD_DURATIONS, CUSTOM_PERIOD_PRESETS, LEVEL_HOURS, LEVEL_NAMES, PERIOD_LENGTHS, TT_DAYS, addCustomPeriod, canEditTimetable, cascadePeriodTime, defaultTimetable, fmt12, getTimetable, levelOf, onVacation, periodMinutes, retimeTimetable, setPeriodMinutes, validTimetableTimes, type Timetable, type TimetableLevel } from "@/lib/timetable";

export const Route = createFileRoute("/_authenticated/timetable")({
  head: () => ({
    meta: [
      { title: "Class Timetable — EduReport" },
      { name: "description", content: "GES/NaCCA class timetables for KG 1 to Basic 9 with weekly and daily views." },
      { property: "og:title", content: "Class Timetable — EduReport" },
      { property: "og:description", content: "Weekly and daily GES school timetables with lesson reminders for JHS subject teachers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TimetablePage,
});

const inp = "w-full rounded border border-border bg-card px-1.5 py-1 text-sm";

function TimetablePage() {
  const { school, setSchool } = useAppData();
  const cloud = useCloud();
  const [classId, setClassId] = useState<ClassId>("b7");
  const [view, setView] = useState<"weekly" | "daily">("weekly");
  const [day, setDay] = useState<string>("Monday");
  const [edit, setEdit] = useState(false);
  const [tt, setTt] = useState<Timetable>(() => defaultTimetable("b7"));
  const isHead = !cloud.schoolId || cloud.role === "headteacher";
  const canEdit = canEditTimetable({ inSchool: !!cloud.schoolId, role: cloud.role, userId: cloud.userId, assignments: school.classAssignments, classId });
  const [hoursOpen, setHoursOpen] = useState(false);
  const [level, setLevel] = useState<TimetableLevel>("primary");
  const [openT, setOpenT] = useState(LEVEL_HOURS.primary.open);
  const [closeT, setCloseT] = useState(LEVEL_HOURS.primary.close);
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("Worship");
  const [customMins, setCustomMins] = useState(40);
  const classList = schoolClassIds(school);
  if (!classList.includes(classId)) {
    const fallback = classList.find((c) => c.startsWith("b7")) ?? classList[0]!;
    setClassId(fallback);
    setTt(getTimetable(school, fallback));
  }

  useEffect(() => {
    const d = TT_DAYS[new Date().getDay() - 1];
    if (d) setDay(d);
    if (window.innerWidth < 640) setView("daily");
  }, []);
  useEffect(() => { setTt(getTimetable(school, classId)); setEdit(false); }, [classId, school]);

  const subjects = getClassLevel(classId).subjects;
  const setCell = (d: string, i: number, v: string) => setTt((t) => ({ ...t, cells: { ...t.cells, [d]: (t.cells[d] ?? []).map((x, j) => (j === i ? v : x)) } }));
  const setPer = (i: number, k: "start" | "end", v: string) => setTt((t) => {
    const next = cascadePeriodTime(t, i, k, v);
    if (!next) { toast.error("Choose a later, non-overlapping time within the school day."); return t; }
    return next;
  });
  const setLen = (i: number, minutes: number) => setTt((t) => {
    const next = setPeriodMinutes(t, i, minutes);
    if (!next) { toast.error("That length runs past the end of the day. Choose a shorter one."); return t; }
    return next;
  });
  const lengthPicker = (i: number) => {
    const p = tt.periods[i];
    if (!p) return null;
    const mins = periodMinutes(p);
    const options = [...new Set([...PERIOD_LENGTHS, mins])].filter((m) => m > 0).sort((a, b) => a - b);
    return (
      <select aria-label={`${p.label} length`} className={inp} value={mins} onChange={(e) => setLen(i, Number(e.target.value))}>
        {options.map((m) => <option key={m} value={m}>{m === 60 ? "1 hour" : m === 120 ? "2 hours" : m === 90 ? "1 hr 30 min" : `${m} minutes`}</option>)}
      </select>
    );
  };
  const vacationNow = onVacation(school);
  const save = () => {
    if (!validTimetableTimes(tt)) { toast.error("Check the period times: each must be later than the previous one."); return; }
    setSchool({ timetables: { ...(school.timetables ?? {}), [classId]: tt } }); setEdit(false); toast.success("Timetable saved");
  };
  const addSlot = (isBreak: boolean) => setTt((t) => {
    const last = t.periods[t.periods.length - 1];
    const start = last?.end ?? "14:00";
    const [h, m] = start.split(":").map(Number);
    const endMin = (h ?? 14) * 60 + (m ?? 0) + (isBreak ? 20 : 40);
    const end = `${String(Math.floor(endMin / 60) % 24).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
    const label = isBreak ? (prompt("Break name", "Third Break") || "Third Break") : `P${t.periods.filter((p) => !p.isBreak).length + 1}`;
    const cells = Object.fromEntries(TT_DAYS.map((d) => [d, [...(t.cells[d] ?? []), isBreak ? label : "Free / Library"]]));
    return { periods: [...t.periods, { start, end, label, isBreak }], cells };
  });
  const delSlot = (i: number) => setTt((t) => ({
    periods: t.periods.filter((_, j) => j !== i),
    cells: Object.fromEntries(TT_DAYS.map((d) => [d, (t.cells[d] ?? []).filter((_, j) => j !== i)])),
  }));
  const addActivity = () => {
    const next = addCustomPeriod(tt, customName, customMins);
    if (!next) { toast.error("Enter an activity name, a valid duration, and leave room before midnight."); return; }
    setTt(next);
    setCustomOpen(false);
  };
  const pickLevel = (l: TimetableLevel) => { setLevel(l); setOpenT(LEVEL_HOURS[l].open); setCloseT(LEVEL_HOURS[l].close); };
  const applyHours = () => {
    const ids = classList.filter((c) => levelOf(c) === level);
    if (ids.length === 0) { toast.error(`No ${LEVEL_NAMES[level]} classes in this school`); return; }
    const next: Record<string, Timetable> = {};
    for (const c of ids) {
      const r = retimeTimetable(getTimetable(school, c), openT, closeT);
      if (!r) { toast.error("Closing time must be later than opening time, with room for lessons after the breaks."); return; }
      next[c] = r;
    }
    if (!window.confirm(`Set ${ids.length} ${LEVEL_NAMES[level]} class${ids.length === 1 ? "" : "es"} to ${fmt12(openT)} – ${fmt12(closeT)}? Subjects stay the same.`)) return;
    setSchool({ timetables: { ...(school.timetables ?? {}), ...next } });
    setHoursOpen(false);
    toast.success(`${LEVEL_NAMES[level]} hours updated`);
  };
  const reset = () => { setTt(defaultTimetable(classId)); toast("GES default loaded — tap Save to keep it"); };
  const askNotify = async () => {
    if (typeof Notification === "undefined") { toast("Reminders will show inside the app"); return; }
    const r = await Notification.requestPermission();
    toast(r === "granted" ? "Lesson reminders turned on" : "Reminders will show inside the app");
  };

  const cell = (d: string, i: number) => {
    const v = tt.cells[d]?.[i] ?? "";
    const p = tt.periods[i];
    if (!p) return null;
    if (!edit || p.isBreak || p.isActivity) return <span className={p.isBreak ? "italic text-muted-foreground" : "font-semibold"}>{v}</span>;
    return (
      <select className={inp} value={v} onChange={(e) => setCell(d, i, e.target.value)}>
        {[v, ...subjects.filter((s) => s !== v), "Free / Library"].map((s) => <option key={s}>{s}</option>)}
      </select>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader schoolName={school.name} term={school.term} year={school.academicYear} />
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-5">
        <h1 className="text-2xl font-bold">📅 Class Timetable</h1>
        <div className="no-print flex flex-wrap items-center gap-2 max-sm:[&_button]:px-2 max-sm:[&_button]:text-sm">
          <select aria-label="Select class" className="h-10 min-w-0 rounded-md border border-border bg-card px-3 font-bold" value={classId} onChange={(e) => setClassId(e.target.value as ClassId)}>
            {schoolClassIds(school).map(getClassLevel).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div className="flex overflow-hidden rounded-md border border-border">
            {(["weekly", "daily"] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className={`px-3 py-2 font-bold ${view === v ? "bg-primary text-primary-foreground" : "bg-card"}`}>
                {v === "weekly" ? "Weekly" : "Daily"}
              </button>
            ))}
          </div>
          <button onClick={() => window.print()} className="rounded-md border border-border bg-card px-3 py-2 font-bold">🖨 Print</button>
          {canEdit && !edit && <button onClick={() => setEdit(true)} className="rounded-md border border-border bg-card px-3 py-2 font-bold">✏️ Edit</button>}
          {isHead && !edit && <button onClick={() => { if (!hoursOpen) pickLevel(levelOf(classId)); setHoursOpen((o) => !o); }} className="rounded-md border border-border bg-card px-3 py-2 font-bold">⏰ Level hours</button>}
          {edit && <>
            <button onClick={save} className="rounded-md bg-primary px-3 py-2 font-bold text-primary-foreground">Save</button>
            <button onClick={() => addSlot(false)} className="rounded-md border border-border bg-card px-3 py-2 font-bold">+ Add period</button>
            <button onClick={() => addSlot(true)} className="rounded-md border border-border bg-card px-3 py-2 font-bold">+ Add break</button>
            <Button variant="outline" onClick={() => { setCustomName("Worship"); setCustomMins(40); setCustomOpen(true); }}><Plus aria-hidden="true" />Add custom period</Button>
            <button onClick={reset} className="rounded-md border border-border bg-card px-3 py-2 font-bold">Load GES default</button>
            <button onClick={() => { setTt(getTimetable(school, classId)); setEdit(false); }} className="px-3 py-2 font-bold">Cancel</button>
          </>}
        </div>
        {!canEdit && (
          <p className="no-print rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">View only — the class teacher assigned in School Cloud or the headteacher can change this timetable.</p>
        )}
        {edit && <p className="no-print rounded-md border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-muted-foreground"><strong className="text-foreground">Flexible times:</strong> enter any exact start or end time. Periods can have different lengths — pick 45 minutes, 1 hour or any other length under each time — and every later period moves forward automatically.</p>}
        {hoursOpen && isHead && (
          <section className="no-print space-y-3 rounded-lg border border-border bg-card p-4">
            <p className="font-bold">⏰ School hours by level</p>
            <div className="flex overflow-hidden rounded-md border border-border">
              {(["kg", "primary", "jhs"] as const).map((l) => (
                <button key={l} onClick={() => pickLevel(l)} className={`flex-1 px-2 py-2 text-sm font-bold ${level === l ? "bg-primary text-primary-foreground" : "bg-card"}`}>{LEVEL_NAMES[l]}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-bold">Opening time<input type="time" className={`${inp} mt-1 h-10`} value={openT} onChange={(e) => setOpenT(e.target.value)} /></label>
              <label className="text-sm font-bold">Closing time<input type="time" className={`${inp} mt-1 h-10`} value={closeT} onChange={(e) => setCloseT(e.target.value)} /></label>
            </div>
            <p className="text-xs text-muted-foreground">Usual hours: KG 8:00 AM – 1:00 PM · Primary 7:30 AM – 1:30 PM · JHS 7:30 AM – 3:00 PM. Breaks keep their length; lessons adjust to fit your school's opening and closing times. Use Edit to give any period its own exact duration.</p>
            <button onClick={applyHours} className="w-full rounded-md bg-primary px-3 py-2 font-bold text-primary-foreground">Apply to all {LEVEL_NAMES[level]} classes</button>
          </section>
        )}
        {getClassLevel(classId).stage === "Junior High" && (
          <p className="no-print rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
            Subject teachers assigned in School Cloud get a reminder 10 minutes before their lesson.{" "}
            <button onClick={askNotify} className="font-bold underline">Turn on phone reminders</button>
          </p>
        )}
        {(isHead || vacationNow) && (
          <section className="no-print rounded-md border border-border bg-card px-3 py-2 text-sm">
            {isHead && (
              <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <span className="min-w-0">
                  <span className="block font-bold">Lesson reminders during vacation</span>
                  <span className="block text-xs text-muted-foreground">Off: reminders rest from the day after your Vacation Date until Reopening. Turn on only for holiday classes.</span>
                </span>
                <Switch aria-label="Lesson reminders during vacation" checked={!!school.vacationReminders} onCheckedChange={(on) => setSchool({ vacationReminders: on })} />
              </label>
            )}
            {vacationNow && (
              <p className={`font-semibold text-muted-foreground ${isHead ? "mt-2" : ""}`}>
                {school.vacationReminders ? "🏖️ School is on vacation — reminders are kept on for holiday classes." : "🏖️ School is on vacation — lesson reminders are paused until reopening."}
              </p>
            )}
          </section>
        )}

        {view === "daily" && (
          <div className="no-print flex gap-1 overflow-x-auto">
            {TT_DAYS.map((d) => (
              <button key={d} onClick={() => setDay(d)} className={`rounded-md px-3 py-2 font-bold ${day === d ? "bg-primary text-primary-foreground" : "bg-card border border-border"}`}>{d}</button>
            ))}
          </div>
        )}

        <div className="print-sheet-tt">
          <p className="hidden text-center text-lg font-bold print:block">{school.name} — {getClassLevel(classId).name} Timetable</p>
          {view === "weekly" ? (
            <div className="overflow-x-auto rounded-md border border-border bg-card">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="bg-secondary">
                    <th className="border border-border p-2 text-left font-bold">Time</th>
                    {TT_DAYS.map((d) => <th key={d} className="border border-border p-2 font-bold">{d}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {tt.periods.map((p, i) => (
                    <tr key={i} className={p.isBreak ? "bg-muted" : p.isActivity ? "bg-accent/40" : ""}>
                      <td className="whitespace-nowrap border border-border p-2 font-bold">
                        {edit ? <div className="space-y-1"><div className="flex gap-1"><input type="time" aria-label={`${p.label} start time`} className={inp} value={p.start} onChange={(e) => setPer(i, "start", e.target.value)} /><input type="time" aria-label={`${p.label} end time`} className={inp} value={p.end} onChange={(e) => setPer(i, "end", e.target.value)} /><button onClick={() => delSlot(i)} aria-label="Delete slot" className="px-1 font-bold text-destructive">✕</button></div>{lengthPicker(i)}</div>
                          : `${fmt12(p.start)} – ${fmt12(p.end)}`}
                      </td>
                      {TT_DAYS.map((d) => <td key={d} className="border border-border p-2 text-center">{cell(d, i)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-2">
              {tt.periods.map((p, i) => (
                <div key={i} className={`flex items-center gap-3 rounded-md border border-border p-3 ${p.isBreak ? "bg-muted" : p.isActivity ? "bg-accent/40" : "bg-card"}`}>
                  <div className={edit ? "w-32 shrink-0 space-y-1" : "w-28 shrink-0 font-bold"}>
                    {edit ? (
                      <>
                        <input type="time" aria-label={`${p.label} start time`} className={inp} value={p.start} onChange={(e) => setPer(i, "start", e.target.value)} />
                        <input type="time" aria-label={`${p.label} end time`} className={inp} value={p.end} onChange={(e) => setPer(i, "end", e.target.value)} />
                        {lengthPicker(i)}
                        <button onClick={() => delSlot(i)} className="text-xs font-bold text-destructive">✕ Delete</button>
                      </>
                    ) : (
                      <>{fmt12(p.start)}<br /><span className="text-sm text-muted-foreground">to {fmt12(p.end)}</span></>
                    )}
                  </div>
                  <div className="flex-1 text-lg">{cell(day, i)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add custom period</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">Quick presets</p>
              <div className="flex flex-wrap gap-1.5">
                {CUSTOM_PERIOD_PRESETS.map((preset) => (
                  <Button key={preset} type="button" size="sm" variant={customName === preset ? "default" : "outline"} onClick={() => setCustomName(preset)}>
                    {preset}
                  </Button>
                ))}
              </div>
            </div>
            <label className="block space-y-1.5 text-sm font-medium">
              Activity name
              <Input value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="e.g. Worship, PLC, Clubs" />
            </label>
            <div className="space-y-2">
              <p className="text-sm font-medium">Duration (minutes)</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {CUSTOM_PERIOD_DURATIONS.map((m) => (
                  <Button key={m} type="button" size="sm" variant={customMins === m ? "default" : "outline"} onClick={() => setCustomMins(m)}>
                    {m} min
                  </Button>
                ))}
                <Input type="number" min={5} max={240} aria-label="Custom duration in minutes" className="w-20" value={customMins} onChange={(e) => setCustomMins(Math.max(0, Number(e.target.value)))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCustomOpen(false)}>Cancel</Button>
            <Button type="button" onClick={addActivity}>Add period</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
