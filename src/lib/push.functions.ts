import { z } from "zod";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getVapidPublicKey = createServerFn({ method: "GET" }).handler(async () => {
  return { publicKey: process.env["VAPID_PUBLIC_KEY"] ?? "" };
});

export const sendAnnouncementPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { announcementId: string }) => z.object({ announcementId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isDev } = await context.supabase.rpc("is_developer");
    if (!isDev) throw new Error("Forbidden");

    const publicKey = process.env["VAPID_PUBLIC_KEY"];
    const privateKey = process.env["VAPID_PRIVATE_KEY"];
    if (!publicKey || !privateKey) return { sent: 0, skipped: true };

    const [{ supabaseAdmin }, { sendWebPush }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/webPush.server"),
    ]);

    const { data: notice, error: noticeError } = await context.supabase.from("developer_announcements").select("id, title, body, revision, active").eq("id", data.announcementId).single();
    if (noticeError || !notice?.active) throw new Error("Active announcement not found");
    let after: string | null = null;
    let sent = 0;
    for (;;) {
      const result: { data: { id: string; endpoint: string; p256dh: string; auth: string }[] | null; error: { message: string } | null } = await context.supabase.rpc("dev_announcement_push_targets", { _announcement: notice.id, ...(after ? { _after: after } : {}) });
      const error = result.error;
      const targets: { id: string; endpoint: string; p256dh: string; auth: string }[] | null = result.data;
      if (error) throw new Error("Could not load announcement recipients");
      if (!targets?.length) break;
      const goneIds: string[] = [];
      for (let i = 0; i < targets.length; i += 6) {
        await Promise.all(targets.slice(i, i + 6).map(async (sub) => {
          if (!sub.endpoint || !sub.p256dh || !sub.auth) return;
          const res = await sendWebPush(sub,
            { title: notice.title, body: notice.body.slice(0, 180), url: "/setup", tag: `edureport-notice-${notice.id}-${notice.revision}` },
            { publicKey, privateKey });
          if (res.ok) sent++;
          else if (res.gone) goneIds.push(sub.id);
        }));
      }
      if (goneIds.length) await supabaseAdmin.from("push_subscriptions").delete().in("id", goneIds);
      after = targets[targets.length - 1]?.id ?? null;
      if (!after) break;
    }
    return { sent, skipped: false };
  });