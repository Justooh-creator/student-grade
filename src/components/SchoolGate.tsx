import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, School, Share2, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { loadSchool, useCloud } from "@/lib/cloud";
import { buildHeadInviteUrl, buildSchoolInviteUrl, normalizeJoinCode } from "@/lib/invite";
import { Button } from "@/components/ui/button";

type Path = "setup" | "join";

/** First step after sign-up: set the school up or join its staff before the main tabs open. */
export function SchoolGate({ userId, userName, onHold }: { userId: string; userName?: string; onHold: (hold: boolean) => void }) {
  const cloud = useCloud();
  const [path, setPath] = useState<Path | null>(null);
  const [schoolName, setSchoolName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);

  async function setUp() {
    const name = schoolName.trim();
    if (!name || busy) return;
    setBusy(true);
    onHold(true);
    const { error } = await supabase.rpc("create_school", { _name: name });
    if (error) { onHold(false); toast.error(error.message); }
    else { await loadSchool(userId); setCreated(true); }
    setBusy(false);
  }

  async function join() {
    const joinCode = normalizeJoinCode(code);
    if (!joinCode || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("join_school", { _code: joinCode });
    if (error) toast.error(/not found/i.test(error.message) ? "That School Code was not found. Check it with your headteacher." : error.message);
    else { await loadSchool(userId); toast.success("You have joined your school staff."); }
    setBusy(false);
  }

  const input = "mt-1.5 h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
  const choice = (active: boolean) => `flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors ${active ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted"}`;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-primary-foreground/15 bg-primary px-5 py-4 text-primary-foreground shadow-md">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <img src="/icon-192.png" alt="EduReport logo" className="h-11 w-11 rounded-xl object-contain" />
          <p className="font-display text-xl font-black tracking-tight">EduReport Ghana</p>
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 py-6">
        {created ? (
          <section className="rounded-2xl border border-primary/30 bg-card p-5 text-center shadow-sm" role="status">
            <CheckCircle2 className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
            <h1 className="mt-2 font-display text-2xl font-black text-foreground">Your school is set up</h1>
            <p className="mt-1 text-sm text-muted-foreground">{cloud.schoolName}</p>
            <p className="mt-4 text-sm font-bold text-foreground">Your School Code</p>
            <p className="num mt-1 text-4xl font-black tracking-[0.3em] text-primary">{cloud.joinCode}</p>
            <p className="mt-3 text-sm text-muted-foreground">Send it to your teachers. One tap on the link adds them to your staff.</p>
            {cloud.joinCode && (
              <Button asChild className="mt-4 h-12 w-full text-base font-bold">
                <a href={buildSchoolInviteUrl(cloud.schoolName ?? "", cloud.joinCode)} target="_blank" rel="noreferrer"><Share2 />Share Code on WhatsApp</a>
              </Button>
            )}
            <Button variant="outline" className="mt-3 h-12 w-full text-base font-bold" onClick={() => onHold(false)}>Continue to School Details<ArrowRight /></Button>
          </section>
        ) : (
          <>
            <h1 className="font-display text-2xl font-black text-foreground">Welcome to EduReport!</h1>
            <p className="mt-1 text-sm text-muted-foreground">Connect your school to continue. Choose the one that fits you:</p>

            <div className="mt-5 space-y-3">
              <button type="button" className={choice(path === "setup")} aria-pressed={path === "setup"} onClick={() => setPath("setup")}>
                <School className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-base font-black text-foreground">School Setup</span>
                  <span className="block text-sm text-muted-foreground">Headteacher or IT coordinator — set the school up once and get a School Code for your staff.</span>
                </span>
              </button>
              {path === "setup" && (
                <div className="rounded-2xl border border-border bg-card p-4">
                  <label className="block text-sm font-bold text-foreground">School name
                    <input className={input} value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="e.g. Apam D/A Basic School" autoComplete="organization" />
                  </label>
                  <Button className="mt-3 h-12 w-full text-base font-bold" disabled={busy || !schoolName.trim()} onClick={setUp}>{busy ? "Setting up…" : "Set Up School"}</Button>
                  <p className="mt-2 text-xs text-muted-foreground">Only one person sets the school up. Everyone else joins with the School Code.</p>
                </div>
              )}

              <button type="button" className={choice(path === "join")} aria-pressed={path === "join"} onClick={() => setPath("join")}>
                <Users className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-base font-black text-foreground">Join Your Staff</span>
                  <span className="block text-sm text-muted-foreground">Class teacher or staff — enter the School Code from your headteacher.</span>
                </span>
              </button>
              {path === "join" && (
                <div className="rounded-2xl border border-border bg-card p-4">
                  <label className="block text-sm font-bold text-foreground">School Code
                    <input className={`${input} num font-bold uppercase tracking-[0.3em]`} maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="4A9F2C" autoCapitalize="characters" autoComplete="off" />
                  </label>
                  <Button className="mt-3 h-12 w-full text-base font-bold" disabled={busy || !normalizeJoinCode(code)} onClick={join}>{busy ? "Joining…" : "Join School"}</Button>
                  <p className="mt-4 text-sm text-muted-foreground">Headteacher has not set the school up yet?</p>
                  <Button asChild variant="outline" className="mt-2 h-11 w-full font-bold">
                    <a href={buildHeadInviteUrl(userName)} target="_blank" rel="noreferrer"><Share2 />Send WhatsApp invite to Head</a>
                  </Button>
                </div>
              )}
            </div>

            <p className="mt-6 text-sm text-muted-foreground">Anything already saved on this phone stays safe and can be added to your school afterwards.</p>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <Link to="/help" className="font-bold text-primary underline">Help</Link>
              <a href="https://wa.me/233530887628" target="_blank" rel="noreferrer" className="font-bold text-primary underline">Chat on WhatsApp</a>
              <Link to="/auth" className="font-bold text-primary underline">Use a different account</Link>
            </p>
          </>
        )}
      </main>
    </div>
  );
}
