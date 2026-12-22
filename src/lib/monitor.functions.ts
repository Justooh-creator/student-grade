import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { alertPush } from "@/lib/health";

/** One urgent alert per school every 30 minutes; everything else waits for the daily summary. */
const QUIET_MINUTES = 30;

/**
 * Phone alert to the developer for an urgent incident the caller has just reported. Only the
 * reporter's own, un-alerted, urgent incident qualifies, so this cannot be used to send messages.
 */
export const alertDeveloper = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const [{ supabaseAdmin }, { pushToDevelopers }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/monitor.server"),
    ]);
    const { data: inc } = await supabaseAdmin
      .from("app_incidents")
      .select("id, kind, severity, message, school_id, user_id, alerted_at, first_seen")
      .eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!inc || inc.severity !== "critical" || inc.alerted_at) return { sent: 0 };

    const since = new Date(Date.now() - QUIET_MINUTES * 60_000).toISOString();
    const recent = supabaseAdmin.from("app_incidents").select("id", { count: "exact", head: true }).gt("alerted_at", since);
    const { count } = await (inc.school_id ? recent.eq("school_id", inc.school_id) : recent.eq("user_id", context.userId));
    if ((count ?? 0) > 0) return { sent: 0 };

    const { data: claimed } = await supabaseAdmin.from("app_incidents").update({ alerted_at: new Date().toISOString() }).eq("id", inc.id).is("alerted_at", null).select("id");
    if (!claimed?.length) return { sent: 0 };

    const [{ data: school }, { data: person }] = await Promise.all([
      inc.school_id ? supabaseAdmin.from("schools").select("name").eq("id", inc.school_id).maybeSingle() : Promise.resolve({ data: null }),
      supabaseAdmin.from("profiles").select("display_name, email").eq("id", context.userId).maybeSingle(),
    ]);
    const push = alertPush({ kind: inc.kind, message: inc.message, school: school?.name || "No school yet", person: person?.display_name || person?.email || "a teacher", at: inc.first_seen });
    const { sent } = await pushToDevelopers({ ...push, url: "/settings", tag: `edureport-incident-${inc.id}` });
    return { sent };
  });
