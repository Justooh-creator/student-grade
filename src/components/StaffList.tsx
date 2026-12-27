import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAppData } from "@/lib/store";
import { staffDuties, type StaffMember } from "@/lib/staffList";

/** Read-only staff list for class teachers: colleagues with their classes and subjects, no admin controls. */
export function StaffList({ schoolId, userId }: { schoolId: string; userId: string }) {
  const { school } = useAppData();
  const { data: members = [], isPending, isError } = useQuery({
    queryKey: ["staff-list", schoolId],
    queryFn: async (): Promise<StaffMember[]> => {
      const { data: ms, error } = await supabase.from("school_members").select("user_id, role").eq("school_id", schoolId);
      if (error) throw error;
      const ids = (ms ?? []).map((m) => m.user_id);
      if (!ids.length) return [];
      const { data: ps, error: pErr } = await supabase.from("profiles").select("id, display_name").in("id", ids);
      if (pErr) throw pErr;
      return (ms ?? []).map((m) => ({ user_id: m.user_id, role: m.role, name: ps?.find((p) => p.id === m.user_id)?.display_name || "Teacher" }));
    },
  });
  const staff = staffDuties(school, members);

  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <p className="font-bold">Staff members{staff.length > 0 && ` (${staff.length})`}</p>
      <p className="mt-1 text-sm text-muted-foreground">Your colleagues and the classes and subjects your headteacher assigned to them.</p>
      {isPending ? <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
        : isError ? <p className="mt-3 text-sm text-muted-foreground">Could not load the staff list. Check your internet and open this page again.</p>
        : (
          <ul className="mt-3 divide-y divide-border">
            {staff.map((m) => (
              <li key={m.user_id} className="py-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <p className="min-w-0 break-words text-sm font-bold">{m.name}{m.user_id === userId && " (you)"}</p>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${m.role === "headteacher" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                    {m.role === "headteacher" ? "Headteacher" : "Teacher"}
                  </span>
                </div>
                {m.classes.length > 0 && <p className="mt-1 text-xs"><b>Class:</b> {m.classes.join(", ")}</p>}
                {m.subjects.map((s) => (
                  <p key={s.className} className="mt-1 text-xs"><b>{s.className}:</b> {s.subjects.join(", ")}</p>
                ))}
                {m.classes.length === 0 && m.subjects.length === 0 && m.role !== "headteacher" && (
                  <p className="mt-1 text-xs text-muted-foreground">No class assigned yet</p>
                )}
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
