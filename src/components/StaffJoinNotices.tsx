import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { retryStaffJoinAlert } from "@/lib/staffJoin.functions";
import { Button } from "@/components/ui/button";

export function StaffJoinNotices({ schoolId, userId }: { schoolId: string; userId: string }) {
  const queryClient = useQueryClient();
  const key = ["staff-join-notices", schoolId, userId];
  const notices = useQuery({ queryKey: key, queryFn: async () => {
    const { data, error } = await supabase.from("staff_join_notices").select("id, teacher_name, created_at, push_sent_at").eq("school_id", schoolId).order("created_at", { ascending: false }).order("id").limit(20);
    if (error) throw new Error("Could not load new-staff notices");
    const ids = (data ?? []).map((n) => n.id);
    const read = ids.length ? await supabase.from("staff_join_notice_reads").select("notice_id").eq("user_id", userId).in("notice_id", ids) : { data: [], error: null };
    if (read.error) throw new Error("Could not load notice acknowledgements");
    return (data ?? []).filter((n) => !read.data?.some((r) => r.notice_id === n.id));
  } });
  const retry = useServerFn(retryStaffJoinAlert);
  const send = useMutation({ mutationFn: retry, onSuccess: (result) => { if (result.skipped) toast.info("Phone alerts are not available yet. This staff notice stays saved."); else toast.success("Staff phone alert checked."); void queryClient.invalidateQueries({ queryKey: key }); }, onError: () => toast.error("Phone alert could not be sent. Try again later.") });
  const acknowledge = useMutation({ mutationFn: async (id: string) => {
    const { error } = await supabase.from("staff_join_notice_reads").upsert({ notice_id: id, user_id: userId }, { onConflict: "notice_id,user_id", ignoreDuplicates: true });
    if (error) throw error;
  }, onSuccess: () => { void queryClient.invalidateQueries({ queryKey: key }); }, onError: () => toast.error("Could not mark this notice as reviewed.") });
  return <section className="rounded-lg border border-primary/25 bg-card p-5" aria-label="New staff notices">
    <h2 className="font-bold">New staff notices</h2>
    <p className="mt-1 text-sm text-muted-foreground">Review new teachers below and assign their classes. Showing the latest 20 joins.</p>
    {notices.isPending ? <p className="mt-3 text-sm" role="status">Loading staff notices…</p> : notices.isError ? <Button variant="outline" className="mt-3" onClick={() => void notices.refetch()}>Reload staff notices</Button> : !notices.data.length ? <p className="mt-3 text-sm text-muted-foreground">No new staff notices to review.</p> : <ul className="mt-3 divide-y divide-border">
      {notices.data.map((n) => <li key={n.id} className="space-y-2 py-3">
        <p className="break-words text-sm"><b>{n.teacher_name}</b> has joined your school staff.</p>
        <p className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("en-GB")}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={acknowledge.isPending} onClick={() => acknowledge.mutate(n.id)}>Mark reviewed</Button>
          {!n.push_sent_at && <Button size="sm" variant="outline" disabled={send.isPending} onClick={() => send.mutate({ data: { noticeId: n.id } })}>Retry phone alert</Button>}
        </div>
      </li>)}
    </ul>}
  </section>;
}
