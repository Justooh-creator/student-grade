import { describe, expect, it } from "vitest";
import { TT_DAYS, addCustomPeriod, canEditTimetable, cascadePeriodTime, defaultTimetable, lessonRemindersPaused, onVacation, periodMinutes, retimeTimetable, setPeriodMinutes, validTimetableTimes } from "./timetable";

const close = (id: Parameters<typeof defaultTimetable>[0]) => defaultTimetable(id).periods.at(-1)!.end;

describe("level closing times", () => {
  it("KG closes at 1:00 PM", () => { expect(close("kg1")).toBe("13:00"); });
  it("Primary closes at 1:30 PM", () => { expect(close("b4")).toBe("13:30"); });
  it("JHS closes at 3:00 PM", () => { expect(close("b8")).toBe("15:00"); });
});

describe("retimeTimetable", () => {
  it("moves the day to new opening and closing times and keeps break lengths", () => {
    const tt = retimeTimetable(defaultTimetable("b4"), "07:30", "14:00")!;
    expect(tt.periods[0]!.start).toBe("07:30");
    expect(tt.periods.at(-1)!.end).toBe("14:00");
    const snack = tt.periods.find((p) => p.label === "Snack Break")!;
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    expect(mins(snack.end) - mins(snack.start)).toBe(30);
  });
  it("rejects a closing time before the opening time", () => {
    expect(retimeTimetable(defaultTimetable("b4"), "13:00", "08:00")).toBeNull();
  });
});

describe("flexible exact period times", () => {
  it("changes a lesson to 35 minutes and cascades every later slot", () => {
    const base = defaultTimetable("b4");
    const next = cascadePeriodTime(base, 1, "end", "08:35")!;
    expect(periodMinutes(next.periods[1]!)).toBe(35);
    expect(next.periods[2]!.start).toBe("08:35");
    expect(next.periods.at(-1)!.end).toBe("13:15");
    expect(next.cells).toEqual(base.cells);
  });
  it("moves opening time and keeps every unequal period duration", () => {
    const base = defaultTimetable("b4");
    const next = cascadePeriodTime(base, 0, "start", "07:45")!;
    expect(next.periods[0]!.start).toBe("07:45");
    expect(next.periods[0]!.end).toBe("08:15");
    expect(next.periods.map(periodMinutes)).toEqual(base.periods.map(periodMinutes));
  });
  it("allows a school-specific closing time", () => {
    const next = cascadePeriodTime(defaultTimetable("b4"), 8, "end", "14:20")!;
    expect(next.periods.at(-1)!.end).toBe("14:20");
    expect(validTimetableTimes(next)).toBe(true);
  });
  it("rejects overlaps and zero-length periods", () => {
    const base = defaultTimetable("b4");
    expect(cascadePeriodTime(base, 2, "start", "07:00")).toBeNull();
    expect(cascadePeriodTime(base, 1, "end", "08:00")).toBeNull();
  });
});

describe("canEditTimetable", () => {
  const base = { inSchool: true, classId: "b4", assignments: { b4: ["t1"] } };
  it("headteacher edits any class", () => { expect(canEditTimetable({ ...base, role: "headteacher", userId: "h" })).toBe(true); });
  it("assigned class teacher edits own class", () => { expect(canEditTimetable({ ...base, role: "teacher", userId: "t1" })).toBe(true); });
  it("other teachers cannot edit", () => { expect(canEditTimetable({ ...base, role: "teacher", userId: "t2" })).toBe(false); });
  it("offline users can edit", () => { expect(canEditTimetable({ inSchool: false, classId: "b4" })).toBe(true); });
});

describe("custom periods", () => {
  it.each(["Worship", "PLC", "Clubs"])("adds %s to every day without altering existing lessons", (name) => {
    const base = defaultTimetable("b7");
    const next = addCustomPeriod(base, name);
    expect(next?.periods.at(-1)).toEqual({ start: "15:00", end: "15:40", label: name, isActivity: true });
    expect(next?.periods.slice(0, -1)).toEqual(base.periods);
    for (const day of TT_DAYS) {
      expect(next?.cells[day]?.at(-1)).toBe(name);
      expect(next?.cells[day]?.slice(0, -1)).toEqual(base.cells[day]);
    }
  });
  it("keeps a custom activity's duration when school hours change", () => {
    const base = addCustomPeriod(defaultTimetable("b7"), "PLC", 30);
    if (!base) throw new Error("Missing custom timetable");
    const next = retimeTimetable(base, "07:30", "16:00");
    const activity = next?.periods.at(-1);
    expect(activity && periodMinutes(activity)).toBe(30);
  });
  it("rejects blank activity names", () => {
    expect(addCustomPeriod(defaultTimetable("b7"), "  ")).toBeNull();
  });
  it("rejects activities extending beyond midnight", () => {
    expect(addCustomPeriod({ periods: [{ start: "23:00", end: "23:45", label: "P1" }], cells: {} }, "PLC")).toBeNull();
  });
  it("supports custom durations and rejects zero or negative minutes", () => {
    const base = defaultTimetable("b7");
    const next = addCustomPeriod(base, "Worship", 15);
    expect(next?.periods.at(-1)).toEqual({ start: "15:00", end: "15:15", label: "Worship", isActivity: true });
    expect(addCustomPeriod(base, "Worship", 0)).toBeNull();
    expect(addCustomPeriod(base, "Worship", -10)).toBeNull();
  });
});

describe("periods of different lengths", () => {
  it("lets one period be 45 minutes and the next 1 hour, moving later periods", () => {
    const base = defaultTimetable("b7");
    const a = setPeriodMinutes(base, 1, 45)!;
    const b = setPeriodMinutes(a, 2, 60)!;
    expect(periodMinutes(b.periods[1]!)).toBe(45);
    expect(periodMinutes(b.periods[2]!)).toBe(60);
    expect(b.periods[2]!.start).toBe("08:45");
    expect(b.periods[3]!.start).toBe("09:45");
    expect(periodMinutes(b.periods[3]!)).toBe(periodMinutes(base.periods[3]!));
    expect(validTimetableTimes(b)).toBe(true);
  });
  it("rejects a zero length", () => {
    expect(setPeriodMinutes(defaultTimetable("b7"), 1, 0)).toBeNull();
  });
});

describe("vacation pause for lesson reminders", () => {
  const dates = { vacationDate: "17th December 2026", reopeningDate: "5th January 2027" };
  const at = (iso: string) => new Date(`${iso}T09:00:00`);
  it("is on vacation only between the vacation and reopening dates", () => {
    expect(onVacation(dates, at("2026-12-17"))).toBe(false);
    expect(onVacation(dates, at("2026-12-18"))).toBe(true);
    expect(onVacation(dates, at("2027-01-04"))).toBe(true);
    expect(onVacation(dates, at("2027-01-05"))).toBe(false);
  });
  it("pauses reminders on vacation unless the school keeps them on", () => {
    expect(lessonRemindersPaused(dates, at("2026-12-23"))).toBe(true);
    expect(lessonRemindersPaused({ ...dates, vacationReminders: true }, at("2026-12-23"))).toBe(false);
    expect(lessonRemindersPaused(dates, at("2027-01-12"))).toBe(false);
  });
  it("never pauses without a vacation date, and an old one wears off after 45 days", () => {
    expect(onVacation({ reopeningDate: "" }, at("2026-12-23"))).toBe(false);
    expect(onVacation({ vacationDate: "17th December 2026", reopeningDate: "" }, at("2026-12-30"))).toBe(true);
    expect(onVacation({ vacationDate: "17th December 2026", reopeningDate: "" }, at("2027-03-01"))).toBe(false);
  });
});
