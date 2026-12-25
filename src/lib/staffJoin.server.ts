import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { headteacherIds, staffJoinPayload } from "./staffJoin";

/** A caller-rights claim verifies the joiner/head before any privileged recipient lookup. */
export async function dispatchStaffJoin(client: SupabaseClient<Database>, noticeId: string) {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  if (!publicKey || !privateKey) return { sent: 0, skipped: true };
  const { data: notices, error } = await client.rpc("claim_staff_join_push", { _notice: noticeId });
  if (error) throw new Error("Could not verify staff alert");
  const notice = notices?.[0];
  if (!notice) return { sent: 0, skipped: false };
  const [{ supabaseAdmin }, { sendWebPush }] = await Promise.all([
    import("@/integrations/supabase/client.server"), import("./webPush.server"),
  ]);
  let sent = 0;
  try {
    const [{ data: members, error: memberError }, { data: school, error: schoolError }] = await Promise.all([
      supabaseAdmin.from("school_members").select("user_id, role").eq("school_id", notice.school_id).eq("role", "headteacher"),
      supabaseAdmin.from("schools").select("name").eq("id", notice.school_id).single(),
    ]);
    if (memberError || schoolError) throw new Error("Could not load school leadership");
    const ids = headteacherIds(members ?? []);
    if (!ids.length) return { sent, skipped: true };
    let after: string | null = null;
    let failed = false;
    for (;;) {
      const query = supabaseAdmin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", ids).order("id").limit(100);
      const result: { data: { id: string; endpoint: string; p256dh: string; auth: string }[] | null; error: { message: string } | null } = await (after ? query.gt("id", after) : query);
      if (result.error) throw new Error("Could not load headteacher devices");
      const subs = result.data ?? [];
      if (!subs.length) break;
      for (let i = 0; i < subs.length; i += 6) {
        await Promise.all(subs.slice(i, i + 6).map(async (sub) => {
          const res = await sendWebPush(sub, staffJoinPayload(notice.teacher_name, school?.name || "your school", notice.id), { publicKey, privateKey });
          if (res.ok) sent++;
          else if (res.gone) await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
          else failed = true;
        }));
      }
      after = subs[subs.length - 1]?.id ?? null;
      if (!after) break;
    }
    if (!failed) await supabaseAdmin.from("staff_join_notices").update({ push_sent_at: new Date().toISOString() }).eq("id", notice.id);
    return { sent, skipped: false };
  } finally {
    // A failed send remains durable and can be retried from Staff Management.
    await supabaseAdmin.from("staff_join_notices").update({ push_claimed_at: null }).eq("id", notice.id);
  }
}
