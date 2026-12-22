import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendWebPush, type PushPayload } from "@/lib/webPush.server";

/** Send a phone alert to every device the developer has switched notifications on for. */
export async function pushToDevelopers(payload: PushPayload): Promise<{ sent: number; skipped: boolean }> {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  if (!publicKey || !privateKey) return { sent: 0, skipped: true };

  const { data: devs } = await supabaseAdmin.from("user_licenses").select("user_id").eq("permanent", true).limit(20);
  const ids = (devs ?? []).map((d) => d.user_id);
  if (!ids.length) return { sent: 0, skipped: false };

  const { data: subs } = await supabaseAdmin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", ids).limit(12);
  const goneIds: string[] = [];
  let sent = 0;
  await Promise.allSettled((subs ?? []).map(async (sub) => {
    if (!sub.endpoint || !sub.p256dh || !sub.auth) return;
    const res = await sendWebPush(sub, payload, { publicKey, privateKey });
    if (res.ok) sent++;
    else if (res.gone) goneIds.push(sub.id);
  }));
  if (goneIds.length) await supabaseAdmin.from("push_subscriptions").delete().in("id", goneIds);
  return { sent, skipped: false };
}
