import { useState } from "react";
import { format, parse, isValid, getDaysInMonth } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** Optional learner birth date; stores the same ISO value used by reports and sync. */
export function BirthDatePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const parsed = value ? parse(value, "yyyy-MM-dd", new Date()) : undefined;
  const date = parsed && isValid(parsed) ? parsed : undefined;
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(date ?? new Date());
  const today = new Date();
  const choose = (d: Date | undefined) => {
    if (!d || d > today) return;
    onChange(format(d, "yyyy-MM-dd"));
    setOpen(false);
  };
  return (
    <div>
      <span className="block text-[13px] font-bold uppercase tracking-[0.14em] text-foreground">Date of birth (optional)</span>
      <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setMonth(date ?? new Date()); }}>
        <PopoverTrigger asChild>
          <button type="button" aria-label="New learner date of birth" className="mt-1 flex h-10 w-full items-center gap-2 rounded-md border border-border bg-card px-3 text-left text-sm disabled:opacity-50">
            <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
            {date ? format(date, "d MMM yyyy") : <span className="text-muted-foreground">Pick a date (optional)</span>}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0 pointer-events-auto" align="start">
          <Calendar mode="single" selected={date} month={month} onMonthChange={setMonth} onSelect={choose}
            captionLayout="dropdown" startMonth={new Date(1990, 0)} endMonth={today} disabled={{ after: today }} className="p-3 pointer-events-auto" />
          <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2">
            <label className="text-sm">Day
              <select aria-label="Birth day" value="" onChange={(e) => choose(new Date(month.getFullYear(), month.getMonth(), Number(e.target.value)))} className="ml-2 rounded border border-border bg-card px-2 py-1">
                <option value="" disabled>Choose</option>
                {Array.from({ length: getDaysInMonth(month) }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day} disabled={new Date(month.getFullYear(), month.getMonth(), day) > today}>{day}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => { onChange(""); setOpen(false); }} className="text-sm font-semibold text-primary">Clear date</button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** Popup calendar storing dates like "24th October 2026". */
export function ReopenPicker({ value, onChange, placeholder = "Pick reopening date", disabled = false }: { value: string; onChange: (v: string) => void; placeholder?: string; disabled?: boolean }) {
  const parsed = value ? parse(value, "do MMMM yyyy", new Date()) : undefined;
  const date = parsed && isValid(parsed) ? parsed : undefined;
  const [month, setMonth] = useState<Date>(date ?? new Date());
  return (
    <Popover onOpenChange={(o) => o && setMonth(date ?? new Date())}>
      <PopoverTrigger asChild>
        <button type="button" disabled={disabled} className="mt-1 flex h-10 w-full items-center gap-2 rounded-md border border-border bg-card px-3 text-left text-sm outline-none focus:border-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground">
          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
          {value ? value : <span className="text-muted-foreground">{placeholder}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          month={month}
          onMonthChange={setMonth}
          onSelect={(d) => d && onChange(format(d, "do MMMM yyyy"))}
          className="p-3 pointer-events-auto"
        />
      </PopoverContent>
    </Popover>
  );
}
