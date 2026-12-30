import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface LearnerPickerItem {
  id: string;
  /** Roll number, name and admission number, e.g. "1. Aforkpa Gabriel (1260)". */
  label: string;
  /** Class position ("4th", or "—" before any marks); omitted for unranked (KG) classes. */
  position?: string | undefined;
}

/** In-app learner list for SBA entry: the app draws it, so each position can carry the gold of the Position box. */
export function LearnerPicker({ items, value, onChange }: { items: LearnerPickerItem[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = items.find((i) => i.id === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Select learner"
          aria-haspopup="listbox"
          className="grid h-12 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg border-2 border-border bg-card pl-3 pr-3 text-left text-base font-bold outline-hidden focus-visible:border-primary data-[state=open]:border-primary"
        >
          <span className="min-w-0 truncate">{current?.label ?? "Select learner"}</span>
          {current?.position ? <span className="num shrink-0 font-black text-accent">{current.position}</span> : <span />}
          <ChevronDown className="h-6 w-6 shrink-0 text-foreground" strokeWidth={3} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="max-h-[60vh] w-(--radix-popover-trigger-width) min-w-64 overflow-y-auto p-1"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          const el = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[aria-selected="true"]');
          el?.scrollIntoView({ block: "center" });
          el?.focus({ preventScroll: true });
        }}
      >
        <ul role="listbox" aria-label="Learners">
          {items.map((i) => (
            <li key={i.id} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={i.id === value}
                onClick={() => { setOpen(false); if (i.id !== value) onChange(i.id); }}
                className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md px-3 py-2.5 text-left text-base font-semibold outline-hidden hover:bg-muted focus-visible:bg-muted aria-selected:bg-primary/10 aria-selected:font-black"
              >
                <span className="min-w-0 break-words">{i.label}</span>
                {i.position !== undefined && <span className="num shrink-0 font-black text-accent">{i.position}</span>}
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
