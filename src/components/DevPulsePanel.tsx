import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export type PulseOverview = {
  total_teachers: number;
  new_teachers_7d: number;
  connected_teachers: number;
  unconnected_teachers: number;
  active_schools: number;
  total_learners: number;
  push_users: number;
  push_devices: number;
};

export function conversionPercent(connected: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((connected / total) * 100);
}

/** Developer-only live platform health overview. Renders nothing for non-developers. */
export function DevPulsePanel() {
  const [isDev, setIsDev] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pulse, setPulse] = useState<PulseOverview | null>(null);

  const load = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("dev_pulse_overview");
    setBusy(false);
    if (error) {
      toast.error("Could not load platform pulse.");
      return;
    }
    if (data && typeof data === "object") {
      setPulse(data as PulseOverview);
    }
  };

  useEffect(() => {
    supabase.rpc("is_developer").then(({ data }) => {
      if (data) {
        setIsDev(true);
        load();
      }
    });
  }, []);

  if (!isDev) return null;

  const conv = pulse ? conversionPercent(pulse.connected_teachers, pulse.total_teachers) : 0;
  const summary = pulse
    ? `${pulse.total_teachers} teachers · ${pulse.active_schools} schools · ${pulse.total_learners} learners`
    : "Loading live counts…";

  return (
    <section className="rounded-lg border-2 border-amber-400 bg-card p-4 shadow-sm">
      <Button
        variant="ghost"
        className="h-auto w-full justify-between whitespace-normal p-0 text-left"
        aria-expanded={open}
        aria-controls="developer-pulse-overview"
        onClick={() => setOpen(!open)}
      >
        <span className="min-w-0">
          <span className="block font-display text-base font-bold text-primary">📊 Developer: Platform Pulse</span>
          <span className="mt-1 block text-xs text-muted-foreground">{summary}</span>
        </span>
        <span className="ml-2 shrink-0 text-xs">{open ? "Hide" : "Show"}</span>
      </Button>

      {open && (
        <div id="developer-pulse-overview" className="mt-3 space-y-3">
          {pulse && (
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-md border border-border bg-background p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Registered teachers</p>
                <p className="num mt-1 text-2xl font-bold text-foreground">{pulse.total_teachers}</p>
                <p className="text-xs text-primary">+{pulse.new_teachers_7d} this week</p>
              </div>
              <div className="rounded-md border border-border bg-background p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">School conversion</p>
                <p className="num mt-1 text-2xl font-bold text-foreground">{conv}%</p>
                <p className="text-xs text-muted-foreground">
                  {pulse.connected_teachers} in school · {pulse.unconnected_teachers} solo
                </p>
              </div>
              <div className="rounded-md border border-border bg-background p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Schools &amp; learners</p>
                <p className="num mt-1 text-2xl font-bold text-foreground">{pulse.active_schools}</p>
                <p className="text-xs text-muted-foreground">{pulse.total_learners} learners recorded</p>
              </div>
              <div className="rounded-md border border-border bg-background p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Push alert reach</p>
                <p className="num mt-1 text-2xl font-bold text-foreground">{pulse.push_users}</p>
                <p className="text-xs text-muted-foreground">
                  teacher{pulse.push_users === 1 ? "" : "s"} · {pulse.push_devices} device{pulse.push_devices === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">Live counts from EduReport Cloud. Visible only to the developer.</p>
            <Button size="sm" variant="outline" disabled={busy} onClick={load}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}