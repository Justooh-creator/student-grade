import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { BellOff, BellRing, Users } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const route = getRouteApi("/_authenticated/settings");
const response = z.object({
  total: z.number(), this_week: z.number(), matched: z.number(), no_school: z.number(), push_users: z.number(), push_devices: z.number(),
  rows: z.array(z.object({ id: z.string(), display_name: z.string(), email: z.string(), created_at: z.string(), verified: z.boolean(), role: z.string(), school_name: z.string(), has_school: z.boolean(), notification_count: z.number() })),
});

export function DevRegistrationsPanel() {
  const { user } = useUser();
  const [developerId, setDeveloperId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const { registrationSearch, registrationPage, registrationFilter } = route.useSearch();
  const navigate = route.useNavigate();
  useEffect(() => {
    let alive = true;
    setDeveloperId(null);
    if (user) void supabase.rpc("is_developer").then(({ data }) => { if (alive && data) setDeveloperId(user.id); });
    return () => { alive = false; };
  }, [user?.id]);
  const isDev = !!user && developerId === user.id;
  const { data, isFetching, error, refetch } = useQuery({
    queryKey: ["developer-registrations", user?.id, registrationSearch, registrationPage, registrationFilter],
    enabled: isDev,
    // Keep the last list on screen while the next one loads, so the page never shrinks and jumps.
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const result = await supabase.rpc("dev_registration_list", { _search: registrationSearch, _offset: registrationPage * 8, _filter: registrationFilter });
      if (result.error) throw new Error("Could not load registrations. Try again.");
      return response.parse(result.data);
    },
  });
  if (!isDev) return null;
  const pages = Math.max(1, Math.ceil((data?.matched ?? 0) / 8));
  const setFilter = (filter: "all" | "no-school") => void navigate({ search: (prev) => ({ ...prev, registrationFilter: filter, registrationPage: 0 }), replace: true, resetScroll: false });
  return <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
    <Button variant="ghost" className="h-auto w-full justify-between whitespace-normal p-0 text-left" aria-expanded={open} aria-controls="developer-registrations" onClick={() => setOpen(!open)}>
      <span className="min-w-0"><span className="flex items-center gap-2 font-display font-bold text-primary"><Users className="size-5 shrink-0" />Developer: New Registrations</span><span className="mt-1 block text-xs text-muted-foreground">{data ? `${data.total} registered · ${data.push_users} with notifications on` : isFetching ? "Loading…" : "Tap to view accounts"}</span></span>
      <span className="ml-2 shrink-0 text-xs">{open ? "Hide" : "Show"}</span>
    </Button>
    {open && <div id="developer-registrations" className="mt-3 space-y-3">
      {data && <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-md bg-muted/50 p-2"><strong className="block text-base text-foreground">{data.this_week}</strong><span className="text-muted-foreground">This week</span></div>
        <div className="rounded-md bg-muted/50 p-2"><strong className="block text-base text-foreground">{data.no_school}</strong><span className="text-muted-foreground">No school</span></div>
        <div className="rounded-md bg-muted/50 p-2"><strong className="block text-base text-foreground">{data.push_devices}</strong><span className="text-muted-foreground">Active devices</span></div>
      </div>}
      <div className="grid grid-cols-2 gap-2" aria-label="Registration filter">
        <Button size="sm" variant={registrationFilter === "all" ? "default" : "outline"} aria-pressed={registrationFilter === "all"} onClick={() => setFilter("all")}>All accounts</Button>
        <Button size="sm" variant={registrationFilter === "no-school" ? "default" : "outline"} aria-pressed={registrationFilter === "no-school"} onClick={() => setFilter("no-school")}>No school yet{data ? ` (${data.no_school})` : ""}</Button>
      </div>
      <Input aria-label="Search registrations" placeholder="Find teacher, email or school…" value={registrationSearch} maxLength={100} onChange={(event) => void navigate({ search: (prev) => ({ ...prev, registrationSearch: event.target.value, registrationPage: 0 }), replace: true, resetScroll: false })} />
      <div aria-busy={isFetching} className="max-h-80 space-y-2 overflow-y-auto rounded-md border border-border p-2">
        {error ? <p className="text-sm text-destructive">Could not load registrations.</p> : !data ? <p role="status" className="text-sm text-muted-foreground">Loading registrations…</p> : !data.rows.length ? <p className="text-sm text-muted-foreground">No matching registrations.</p> : data.rows.map((row) => <article key={row.id} className={`rounded-md bg-muted/40 p-3 text-sm ${isFetching ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><p className="break-words font-semibold">{row.display_name || "Name not provided"}</p><span className="shrink-0 text-xs text-muted-foreground">{new Date(row.created_at).toLocaleDateString("en-GB")}</span></div>
          <p className="break-all text-xs text-muted-foreground">{row.email}</p>
          <p className="mt-1 break-words text-xs">{row.school_name || "No school joined"} · {row.role === "headteacher" ? "Headteacher" : row.role === "teacher" ? "Teacher" : "Individual"}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <span className={row.verified ? "text-primary" : "text-muted-foreground"}>{row.verified ? "Email verified" : "Email not yet verified"}</span>
            {row.notification_count > 0 ? <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-primary"><BellRing className="size-3.5" />Notifications ON · {row.notification_count} {row.notification_count === 1 ? "device" : "devices"}</span> : <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-muted-foreground"><BellOff className="size-3.5" />Not enabled</span>}
          </div>
        </article>)}
      </div>
      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="outline" disabled={!registrationPage || isFetching} onClick={() => void navigate({ search: (prev) => ({ ...prev, registrationPage: Math.max(0, prev.registrationPage - 1) }), replace: true, resetScroll: false })}>Previous</Button>
        <span className="text-xs text-muted-foreground">Page {registrationPage + 1} of {pages}</span>
        <Button size="sm" variant="outline" disabled={registrationPage + 1 >= pages || isFetching} onClick={() => void navigate({ search: (prev) => ({ ...prev, registrationPage: prev.registrationPage + 1 }), replace: true, resetScroll: false })}>Next</Button>
      </div>
      <Button size="sm" variant="ghost" disabled={isFetching} onClick={() => void refetch()}>Refresh registrations</Button>
    </div>}
  </section>;
}
