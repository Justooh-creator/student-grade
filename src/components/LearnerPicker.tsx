import { useRef, useState } from "react";
import { ChevronDown, Circle, CircleDot } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export interface LearnerPickerItem {
  id: string;
  /** Roll number, name and admission number. */
  label: string;
  /** Omitted for unranked (KG) classes. */
  position?: string | undefined;
}

/** A centred, phone-style chooser keeps large names and gold positions inside the safe viewport. */
export function LearnerPicker({ items, value, onChange }: { items: LearnerPickerItem[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const current = items.find((i) => i.id === value);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" aria-label="Select learner" aria-haspopup="dialog"
          className="grid h-12 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg border-2 border-border bg-card px-3 text-left text-base font-bold outline-hidden focus-visible:border-primary data-[state=open]:border-primary">
          <span className="min-w-0 truncate">{current?.label ?? "Select learner"}</span>
          {current?.position ? <span className="num shrink-0 font-black text-accent">{current.position}</span> : <span />}
          <ChevronDown className="h-6 w-6 shrink-0 text-foreground" strokeWidth={3} aria-hidden />
        </button>
      </DialogTrigger>
      <DialogContent className="learner-picker-dialog w-[calc(100%-1rem)] max-w-2xl gap-0 overflow-hidden rounded-xl p-0"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          const active = list.current?.querySelector<HTMLElement>('[aria-selected="true"]') ?? list.current?.querySelector<HTMLElement>('[role="option"]');
          active?.scrollIntoView({ block: "center" });
          active?.focus({ preventScroll: true });
        }}>
        <DialogTitle className="border-b border-border px-5 py-4 pr-12 text-left text-xl">Select learner</DialogTitle>
        <DialogDescription className="sr-only">Choose a learner. Class positions appear in gold beside each name.</DialogDescription>
        <ul ref={list} role="listbox" aria-label="Learners" className="learner-picker-list overflow-y-auto overscroll-contain divide-y divide-border">
          {items.map((i) => (
            <li key={i.id} role="presentation">
              <button type="button" role="option" aria-selected={i.id === value}
                onKeyDown={(e) => {
                  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
                  e.preventDefault();
                  const options = Array.from(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
                  const index = options.indexOf(e.currentTarget);
                  const next = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : (index + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
                  options[next]?.focus();
                }}
                onClick={() => { setOpen(false); if (i.id !== value) onChange(i.id); }}
                className="grid min-h-16 w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-5 py-4 text-left text-lg font-semibold outline-hidden hover:bg-muted focus-visible:bg-muted aria-selected:bg-primary/10 aria-selected:font-black">
                <span className="min-w-0 break-words">{i.label}</span>
                <span className="num shrink-0 font-black text-accent">{i.position}</span>
                {i.id === value ? <CircleDot className="h-6 w-6 text-primary" aria-hidden /> : <Circle className="h-6 w-6 text-muted-foreground" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
