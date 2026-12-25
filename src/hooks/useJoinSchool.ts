import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { joinSchoolWithAlerts } from "@/lib/staffJoin.functions";

/** Every manual and invite-link join follows the same verified notification path. */
export function useJoinSchool() {
  const join = useServerFn(joinSchoolWithAlerts);
  const queryClient = useQueryClient();
  const mutation = useMutation({ mutationFn: join, onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["staff-join-notices"] }); } });
  return async (code: string) => {
    try { const result = await mutation.mutateAsync({ data: { code: code.trim() } }); return { data: result.schoolId, error: null }; }
    catch (error) { return { data: null, error: { message: error instanceof Error ? error.message : "Could not join school. Try again." } }; }
  };
}
