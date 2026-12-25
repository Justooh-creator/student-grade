import { useJoinSchool } from "@/hooks/useJoinSchool";
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { canOpenApp } from "@/lib/accountAccess";
import { loadSchool, useCloud } from "@/lib/cloud";
import { autoSubscribeNotifications } from "@/lib/pushNotifications";
import { clearPendingJoin, inviteAction, needsSchoolGate, readPendingJoin } from "@/lib/invite";
import { SchoolGate } from "@/components/SchoolGate";

const opening = <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground" role="status">Opening EduReport…</div>;

function AuthenticatedShell() {
  const cloud = useCloud();
  const joinSchool = useJoinSchool();
  const { user } = Route.useRouteContext();
  const pathname = useLocation({ select: (l) => l.pathname });
  const [isDeveloper, setIsDeveloper] = useState<boolean | null>(null);
  const [hold, setHold] = useState(false);
  const [joining, setJoining] = useState(false);
  const inviteBusy = useRef(false);

  useEffect(() => {
    if (!cloud.userId) return;
    void autoSubscribeNotifications({ userId: cloud.userId, schoolId: cloud.schoolId });
  }, [cloud.userId, cloud.schoolId]);

  // Only accounts the server confirms have no school are checked; a failed check never holds anyone back.
  useEffect(() => {
    if (cloud.status !== "no-school" || isDeveloper !== null) return;
    let alive = true;
    void supabase.rpc("is_developer").then(({ data, error }) => { if (alive && !error) setIsDeveloper(Boolean(data)); });
    return () => { alive = false; };
  }, [cloud.status, isDeveloper]);

  // An opened invite link joins the school straight after sign-in, without typing the code.
  useEffect(() => {
    const code = readPendingJoin();
    if (!code || inviteBusy.current || !user) return;
    const action = inviteAction(cloud.status, cloud.joinCode, code);
    if (action === "wait") return;
    clearPendingJoin();
    if (action === "already-member") { toast.success(`You are already on the staff of ${cloud.schoolName || "this school"}.`); return; }
    if (action === "other-school") {
      void supabase.rpc("invite_matches_my_school", { _code: code }).then(({ data, error }) => {
        if (error) toast.error("Could not check this invitation. Reopen the link when connected.");
        else if (data) toast.success(`You are already on the staff of ${cloud.schoolName || "this school"}.`);
        else toast.info(`You already belong to ${cloud.schoolName || "another school"}. To move, open School Cloud and use "Joined the wrong school?".`);
      });
      return;
    }
    inviteBusy.current = true;
    setJoining(true);
    void (async () => {
      const { error } = await joinSchool(code);
      if (error) toast.error("This invite link did not work. Enter your School Code instead.");
      else { await loadSchool(user.id); toast.success("You have joined your school staff."); }
      inviteBusy.current = false;
      setJoining(false);
    })();
  }, [cloud.status, cloud.joinCode, cloud.schoolName, user]);

  if (joining) return opening;
  if (user && (hold || needsSchoolGate(cloud.status, isDeveloper, pathname))) {
    const name = typeof user.user_metadata?.["display_name"] === "string" ? user.user_metadata["display_name"] : "";
    return <SchoolGate userId={user.id} userName={name} onHold={setHold} />;
  }
  return <Outlet />;
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  beforeLoad: async ({ location }) => {
    if (location.hash.includes("type=recovery")) {
      throw redirect({ to: "/reset-password", hash: location.hash, replace: true });
    }
    // Local session read keeps app launch instant; the server still verifies every data request.
    const { data, error } = await supabase.auth.getSession();
    const user = data.session?.user ?? null;
    if (!canOpenApp(user, error)) throw redirect({ to: "/auth", replace: true });
    return { user };
  },
  pendingComponent: () => <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground" role="status">Opening EduReport…</div>,
  component: AuthenticatedShell,
});
