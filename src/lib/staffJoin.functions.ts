import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const joinSchoolWithAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ code: z.string().trim().regex(/^[a-zA-Z0-9]{6}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: schoolId, error } = await context.supabase.rpc("join_school", { _code: data.code });
    if (error) throw new Error(error.message);
    // The membership trigger writes the notice atomically with the actual new join.
    const { data: noticeId } = await context.supabase.rpc("latest_my_staff_join_notice");
    let alertPending = false;
    if (noticeId) {
      try { const { dispatchStaffJoin } = await import("./staffJoin.server"); const outcome = await dispatchStaffJoin(context.supabase, noticeId); alertPending = outcome.skipped; }
      catch { alertPending = true; }
    }
    return { schoolId, alertPending };
  });

export const retryStaffJoinAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ noticeId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { dispatchStaffJoin } = await import("./staffJoin.server");
    return dispatchStaffJoin(context.supabase, data.noticeId);
  });
