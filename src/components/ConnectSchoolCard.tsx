import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { CheckCircle2, School, Share2, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "@/lib/auth";
import { loadSchool, useCloud } from "@/lib/cloud";
import { Button } from "@/components/ui/button";

type RolePath = "head" | "teacher" | null;

export function buildSchoolInviteUrl(schoolName: string, joinCode: string): string {
  const name = schoolName.trim() || "Our school";
  const code = joinCode.trim().toUpperCase();
  const text = `${name} is now set up on EduReport Ghana. Open https://edureportghana.com, sign in, and enter School Code: ${code} to join our school cloud.`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Embedded onboarding card at the top of School Details for teachers not yet connected to a school cloud. */
export function ConnectSchoolCard() {
  const { user, ready } = useUser();
  const cloud = useCloud();
  const [path, setPath] = useState<RolePath>(null);
  const [schoolName, setSchoolName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [justCreated, setJustCreated] = useState(false);

  if (!ready || !user || cloud.status === "loading") return null;

  if (cloud.schoolId) {
    const roleLabel = cloud.role === "headteacher" ? "Headteacher" : "Class Teacher";
    return (
      <section className="mt-4 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
            <p className="truncate font-semibold text-foreground">
              Connected to {cloud.schoolName || "School Cloud"}{" "}
              <span className="font-normal text-muted-foreground">({roleLabel})</span>
              {cloud.joinCode && (
                <span className="num ml-2 rounded bg-background px-1.5 py-0.5 text-xs font-bold tracking-wider text-primary">
                  {cloud.joinCode}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {justCreated && cloud.joinCode && (
              <a
                href={buildSchoolInviteUrl(cloud.schoolName ?? "", cloud.joinCode)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:opacity-90"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share Code on WhatsApp
              </a>
            )}
            <Link to="/school-cloud" className="text-xs font-bold text-primary underline">
              School Cloud
            </Link>
          </div>
        </div>
      </section>
    );
  }

  async function handleCreate() {
    if (!user || !schoolName.trim()) return;
    setBusy(true);
    const { error } = await supabase.rpc("create_school", { _name: schoolName.trim() });
    if (error) {
      toast.error(error.message);
    } else {
      await loadSchool(user.id);
      setJustCreated(true);
      toast.success("School cloud created. Share your 6-character code with your teachers.");
    }
    setBusy(false);
  }

  async function handleJoin() {
    if (!user || joinCode.trim().length < 6) return;
    setBusy(true);
    const { error } = await supabase.rpc("join_school", { _code: joinCode.trim().toUpperCase() });
    if (error) {
      toast.error(error.message);
    } else {
      await loadSchool(user.id);
      toast.success("You joined your school cloud.");
    }
    setBusy(false);
  }

  return (
    <section className="mt-4 rounded-xl border-2 border-primary/40 bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-primary">Connect Your School Cloud</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sync classes, learners, and report cards live with your school team. Choose your role to get started:
          </p>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setPath("head")}
          className={`flex items-center gap-2.5 rounded-lg border-2 p-3 text-left transition-colors ${
            path === "head" ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
          }`}
        >
          <School className="h-5 w-5 shrink-0 text-primary" />
          <span>
            <span className="block text-sm font-bold text-foreground">I am a Headteacher / Admin</span>
            <span className="block text-xs text-muted-foreground">Create our school once &amp; get a code</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setPath("teacher")}
          className={`flex items-center gap-2.5 rounded-lg border-2 p-3 text-left transition-colors ${
            path === "teacher" ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
          }`}
        >
          <Users className="h-5 w-5 shrink-0 text-primary" />
          <span>
            <span className="block text-sm font-bold text-foreground">I am a Class Teacher</span>
            <span className="block text-xs text-muted-foreground">Enter the 6-character school code</span>
          </span>
        </button>
      </div>

      {path === "head" && (
        <div className="mt-4 rounded-lg border border-border bg-background p-3.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-foreground">
            School name
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="e.g. Apam Primary B School"
              className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm font-normal text-foreground outline-none focus:border-primary"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button disabled={busy || !schoolName.trim()} onClick={handleCreate}>
              {busy ? "Creating…" : "Create School Cloud"}
            </Button>
            <span className="text-xs text-muted-foreground">
              Generates a 6-character code to share with your teachers on WhatsApp.
            </span>
          </div>
        </div>
      )}

      {path === "teacher" && (
        <div className="mt-4 rounded-lg border border-border bg-background p-3.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-foreground">
            6-character School Code
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="e.g. 4A9F2C"
              className="num mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm font-bold uppercase tracking-widest text-foreground outline-none focus:border-primary"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button disabled={busy || joinCode.trim().length < 6} onClick={handleJoin}>
              {busy ? "Joining…" : "Join School"}
            </Button>
            <span className="text-xs text-muted-foreground">
              Ask your headteacher for the code so your classes and learners sync automatically.
            </span>
          </div>
        </div>
      )}
    </section>
  );
}