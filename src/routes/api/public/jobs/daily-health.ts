import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { dailySummaryPush, type HealthCounts } from "@/lib/health";

/** Once a day: one short phone summary of app problems and backups for the developer. */
export const Route = createFileRoute("/api/public/jobs/daily-health")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        const [{ supabaseAdmin }, { pushToDevelopers }] = await Promise.all([
          import("@/integrations/supabase/client.server"),
          import("@/lib/monitor.server"),
        ]);
        const { data, error } = await supabaseAdmin.rpc("health_counts");
        if (error || !data) return Response.json({ ok: false }, { status: 500 });

        const now = new Date();
        const push = dailySummaryPush(data as unknown as HealthCounts, now);
        const { sent, skipped } = await pushToDevelopers({ ...push, url: "/settings", tag: `edureport-health-${now.toISOString().slice(0, 10)}` });
        return Response.json({ ok: true, sent, skipped });
      },
    },
  },
});
