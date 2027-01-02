import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BookOpenCheck, Cloud, Eye, EyeOff, FileCheck2, LoaderCircle, LockKeyhole, LogOut, Mail, ClipboardCheck, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "@/lib/auth";
import { accountHome, signupNextStep } from "@/lib/accountAccess";
import { Button } from "@/components/ui/button";
import { signOutWithFingerprint } from "@/lib/biometric";
import { FeatureShowcase } from "@/components/FeatureShowcase";
import { ShareAppButtons } from "@/components/ShareAppButtons";
import { LandingFaq } from "@/components/LandingFaq";
import ghanaianLearnersAsset from "@/assets/ghanaian-school-learners.webp.asset.json";
import { releaseDeviceNotifications } from "@/lib/pushNotifications";
import { readPendingJoin } from "@/lib/invite";

export function AuthPage({ inviteCode }: { inviteCode?: string | undefined } = {}) {
  const { user, ready } = useUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [msg, setMsg] = useState("");
  const [errorMessage, setErrorMessage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem("edureport:remember-email");
    if (saved) setEmail(saved);
    else if (localStorage.getItem("edureport:remember-off")) setRemember(false);
  }, []);

  // Invite links: show which school the teacher is joining; the join itself happens after sign-in.
  const [invite, setInvite] = useState<{ code: string; school: string } | null>(null);
  useEffect(() => {
    const code = inviteCode ?? readPendingJoin();
    if (!code) return;
    let alive = true;
    setInvite({ code, school: "" });
    void supabase.rpc("invite_school_name", { _code: code }).then(({ data }) => { if (alive && typeof data === "string" && data) setInvite({ code, school: data }); });
    return () => { alive = false; };
  }, [inviteCode]);

  function saveRemember() {
    if (remember) { localStorage.setItem("edureport:remember-email", email.trim()); localStorage.removeItem("edureport:remember-off"); }
    else { localStorage.removeItem("edureport:remember-email"); localStorage.setItem("edureport:remember-off", "1"); }
  }

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) {
      void navigate({ to: "/reset-password", hash: window.location.hash, replace: true });
    }
  }, [navigate]);

  const [pendingEmail, setPendingEmail] = useState("");
  const [unverified, setUnverified] = useState(false);
  function showMessage(message: string, error = false) {
    setMsg(message);
    setErrorMessage(error);
    if (!message) setUnverified(false);
  }

  async function resend(addr: string) {
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: addr, options: { emailRedirectTo: `${window.location.origin}/verified` } });
      showMessage(error ? error.message : `A new verification link was sent to ${addr}.`, Boolean(error));
    } catch { showMessage("Could not send the email. Please try again.", true); }
    finally { setBusy(false); }
  }

  const [entering, setEntering] = useState(false);
  async function openApp() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      showMessage("Please sign in to continue.", true);
      return;
    }
    setEntering(true);
    try {
      await navigate({ to: accountHome, replace: true });
    } finally {
      setEntering(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    showMessage("");
    saveRemember();
    try {
      if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { emailRedirectTo: `${window.location.origin}/verified`, data: { display_name: name.trim() } },
        });
        if (error) showMessage(error.message, true);
        else if (signupNextStep(data.session) === "confirm-email") {
          setPendingEmail(email.trim());
          setMode("in");
          setPassword("");
        } else await openApp();
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error && /not confirmed/i.test(error.message)) { setUnverified(true); showMessage("Your email is not verified yet. Open the link we emailed you, or resend it below.", true); }
        else if (error) showMessage(error.message, true);
        else await openApp();
      }
    } catch {
      showMessage("Could not connect. Check your internet and try again.", true);
    } finally { setBusy(false); }
  }

  async function forgotPassword() {
    if (!email.trim()) { showMessage("Enter your email address first.", true); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
      showMessage(error ? error.message : "Check your email for a link to set a new password.", Boolean(error));
    } catch { showMessage("Could not connect. Please try again.", true); }
    finally { setBusy(false); }
  }

  async function signOut() {
    if (!user || busy) return;
    setBusy(true);
    showMessage("");
    try {
      const confirmed = await signOutWithFingerprint(user.id, async () => {
        await releaseDeviceNotifications(user.id);
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      });
      if (!confirmed) { showMessage("Sign-out was not confirmed. You are still signed in.", true); return; }
      await queryClient.cancelQueries();
      queryClient.clear();
      await navigate({ to: "/auth", replace: true });
    } catch {
      showMessage("Sign-out could not be completed. Try again and confirm with your fingerprint or your device PIN/password.", true);
    } finally { setBusy(false); }
  }

  const input = "h-12 w-full rounded-xl border border-input bg-background pl-11 pr-3 text-base outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <div className="min-h-screen bg-background">
      <header className="edureport-header sticky top-0 z-30 overflow-hidden px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="relative mx-auto flex max-w-5xl items-center justify-center gap-3 sm:gap-4">
          <div className="edureport-header-logo flex size-[78px] shrink-0 items-center justify-center rounded-full sm:size-[88px]">
            <img src="/icon-192.png" alt="EduReport logo" className="size-[46px] rounded-xl object-contain sm:size-[52px]" />
          </div>
          <div className="min-w-0 max-w-lg flex-1">
            <p className="edureport-header-title text-center font-display font-black leading-tight tracking-tight">EduReport <span className="edureport-header-gold">Ghana</span></p>
            <p className="edureport-header-description mt-1.5 text-balance text-center text-xs font-medium leading-snug tracking-[0.015em] sm:text-sm sm:leading-relaxed">Empowering Schools. Simplifying Education. Inspiring Excellence.</p>
            <p className="edureport-header-gold mt-2 flex items-center justify-center gap-1.5 text-center text-[0.7rem] font-semibold italic tracking-wide sm:gap-2 sm:text-xs"><span className="edureport-header-tagline-rule h-px w-3.5 shrink-0 sm:w-5" aria-hidden="true" /><span>Built by teachers, for teachers</span><span className="edureport-header-tagline-rule h-px w-3.5 shrink-0 sm:w-5" aria-hidden="true" /></p>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex h-[3px]" aria-hidden="true"><span className="flex-1 bg-ghana-red" /><span className="flex-1 bg-ghana-gold" /><span className="flex-1 bg-ghana-green" /></div>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 py-6 sm:px-5 sm:py-9">
        {!user && invite && (
          <section role="status" className="mb-4 rounded-2xl border-2 border-primary/40 bg-primary/5 p-4 text-center">
            <p className="text-sm font-bold text-primary">You have been invited to join</p>
            <p className="mt-0.5 font-display text-xl font-black text-foreground">{invite.school || "your school staff"}</p>
            <p className="mt-1 text-sm text-muted-foreground">Sign up or sign in below and you will be added automatically. School Code: <strong className="num tracking-widest text-foreground">{invite.code}</strong></p>
          </section>
        )}
        {!user && (
          <section className="relative overflow-hidden rounded-3xl border border-accent/25 bg-welcome shadow-sm" aria-labelledby="welcome-title">
            <div className="grid h-2 grid-cols-3" aria-hidden="true"><span className="bg-ghana-red" /><span className="bg-ghana-gold" /><span className="bg-ghana-green" /></div>
            <div className="relative z-10 px-5 pt-5 text-center">
              <p className="text-sm font-bold text-feature-foreground">Welcome to</p>
              <h1 id="welcome-title" className="font-display text-3xl font-black tracking-tight text-primary sm:text-4xl">EduReport <span className="text-accent">Ghana</span></h1>
              <p className="mx-auto mt-2 max-w-sm text-sm font-medium leading-relaxed text-feature-foreground">School records, assessments and beautiful reports — made simple for Ghanaian teachers.</p>
            </div>
            <div className="mt-3 overflow-hidden">
              <img src={ghanaianLearnersAsset.url} width={1080} height={527} alt="Two smiling Ghanaian learners giving a thumbs-up in front of a Ghanaian primary school building" className="block w-full object-cover object-bottom" />
            </div>
          </section>
        )}
        {!user && <FeatureBadges />}
        {!user && <div className="mt-8"><FeatureShowcase /></div>}
        <div className="mt-6 text-center">
          <div className="flex items-center gap-3" aria-hidden="true"><span className="h-px flex-1 bg-accent/50" /><span className="size-2 rotate-45 bg-accent" /><span className="h-px flex-1 bg-accent/50" /></div>
          <h2 className="mt-3 font-display text-2xl font-black text-foreground">{user ? "Your account" : mode === "up" ? "Create Free Account" : "Welcome back"}</h2>
          {!user && <p className="mt-1 text-sm text-muted-foreground">{mode === "up" ? "Start managing your class in a few simple steps." : "Sign in to continue to your school records."}</p>}
        </div>
        <section className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-lg shadow-primary/5 sm:p-6">
          {!user && pendingEmail ? (
            <div className="text-center" role="status">
              <p className="text-5xl" aria-hidden>✉️</p>
              <h3 className="mt-3 font-display text-xl font-bold">Check your inbox to verify your email</h3>
              <p className="mt-2 text-sm text-muted-foreground">We sent a verification link to <strong className="break-all text-foreground">{pendingEmail}</strong>.</p>
              <ol className="mt-4 space-y-1 text-left text-sm">
                <li>1. Open your email (check Spam or Promotions too).</li>
                <li>2. Tap the link from EduReport to verify.</li>
                <li>3. Come back here and sign in.</li>
              </ol>
              <Button variant="outline" className="mt-5 h-12 w-full" disabled={busy} onClick={() => resend(pendingEmail)}>Resend verification link</Button>
              <Button className="mt-3 h-12 w-full" onClick={() => { setPendingEmail(""); setMode("in"); showMessage(""); }}>Back to Sign in<ArrowRight /></Button>
            </div>
          ) : !ready || entering ? <p className="flex items-center justify-center gap-2 py-5 text-muted-foreground" role="status"><LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" />{entering ? "Opening EduReport…" : "Checking your account…"}</p> : user ? (
            <div className="space-y-4">
              <p className="break-all text-sm text-muted-foreground">Signed in as <strong className="text-foreground">{user.email}</strong></p>
              <Button className="h-12 w-full" onClick={openApp} disabled={busy}>Continue to EduReport<ArrowRight /></Button>
              <Button variant="outline" className="h-12 w-full" onClick={signOut} disabled={busy}><LogOut />Sign out</Button>
            </div>
          ) : (
            <div>
              <form onSubmit={submit} className="space-y-4">
                {mode === "up" && <label className="block text-sm font-bold">Your name<span className="relative mt-1.5 block"><UserRound className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-primary" aria-hidden="true" /><input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={input} placeholder="Enter your full name" /></span></label>}
                <label className="block text-sm font-bold">Email address<span className="relative mt-1.5 block"><Mail className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-primary" aria-hidden="true" /><input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} placeholder="you@example.com" /></span></label>
                <label className="block text-sm font-bold">Password<span className="relative mt-1.5 block"><LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-primary" aria-hidden="true" /><input required type={showPw ? "text" : "password"} minLength={6} autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} pr-12`} placeholder="At least 6 characters" /><button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? "Hide password" : "Show password"} className="absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center text-muted-foreground">{showPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button></span></label>
                <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-primary" />Remember my email</label>
                <Button disabled={busy} className="h-12 w-full rounded-xl text-base font-bold shadow-md shadow-primary/20">{busy ? <><LoaderCircle className="animate-spin motion-reduce:animate-none" />Please wait…</> : <>{mode === "up" ? "Create Free Account" : "Sign in"}<ArrowRight /></>}</Button>
              </form>
              <Button variant="link" className="mt-3 h-auto w-full whitespace-normal py-2 text-center" disabled={busy} onClick={() => { setMode(mode === "in" ? "up" : "in"); showMessage(""); }}>{mode === "up" ? "Already have an account? Sign in" : "New to EduReport? Sign up"}</Button>
              {mode === "in" && <Button variant="link" className="h-auto w-full py-2 text-muted-foreground" disabled={busy} onClick={forgotPassword}>Forgot password?</Button>}
            </div>
          )}
          {msg && <p role={errorMessage ? "alert" : "status"} className={`mt-4 text-sm ${errorMessage ? "text-destructive" : "text-primary"}`}>{msg}</p>}
          {unverified && !pendingEmail && <Button variant="outline" className="mt-3 h-11 w-full" disabled={busy} onClick={() => resend(email.trim())}>Resend verification link</Button>}
        </section>
        {!user && <p className="mt-5 text-center text-sm text-muted-foreground"><strong className="text-foreground">No payment required to start.</strong><br />An active license or gift code is required to print or save report PDFs.</p>}
      </main>
      {!user && (
        <div className="space-y-12 border-t border-border bg-muted/40 py-10">
          <LandingFaq />
          <section aria-labelledby="share-app" className="mx-auto w-full max-w-md px-5 text-center">
            <h2 id="share-app" className="font-display text-xl font-bold text-foreground">Know a teacher who needs this?</h2>
            <p className="mb-3 mt-1 text-sm text-muted-foreground">Share EduReport Ghana with your colleagues in one tap.</p>
            <ShareAppButtons />
          </section>
        </div>
      )}
      <div className="mx-auto w-full max-w-md px-5 pb-8">
        {!user && <footer className="pt-6 text-center text-xs text-muted-foreground"><p>🇬🇭 EduReport Ghana</p><p>A Product of <strong className="text-foreground">JA EduTech Solutions</strong></p><p>Practical digital tools for Ghanaian schools • South Tongu, Ghana</p><p className="mt-1"><a href="https://wa.me/233530887628" target="_blank" rel="noreferrer" className="font-bold text-primary underline">Chat on WhatsApp</a> • <a href="mailto:support@edureportghana.com" className="break-words font-bold text-primary underline">support@edureportghana.com</a></p></footer>}
        <p className="mt-4 text-center text-sm"><Link to="/privacy" className="text-primary underline">Privacy Policy</Link> • <Link to="/terms" className="text-primary underline">Terms &amp; Conditions</Link></p>
        <p className="mt-4 border-t border-border pt-4 text-center text-xs text-muted-foreground">© 2026 JA EduTech Solutions. All rights reserved.</p>
      </div>
    </div>
  );
}

const BADGES = [
  { label: "GES Standard", note: "KG 1 to Basic 9", icon: BookOpenCheck, color: "bg-feature-blue", text: "Built for GES and NaCCA report cards: class SBA and examination scores, the 1–9 grading scale, BECE Best Six and the official KG learning areas." },
  { label: "SBA Support", note: "Simple assessments", icon: ClipboardCheck, color: "bg-feature-green", text: "Enter class assessments and examination scores with automatic totals, grades, remarks and class rankings. Work offline and sync when connected." },
  { label: "Easy Reporting", note: "A4 in a few taps", icon: FileCheck2, color: "bg-feature-peach", text: "Create neat terminal report cards and share them with parents on WhatsApp. No laptop is needed in class." },
  { label: "Cloud Sync", note: "School-wide records", icon: Cloud, color: "bg-feature-violet", text: "The headteacher registers the school and shares a School Code. Teachers join with it so classes, marks and reports stay safely connected." },
];

function FeatureBadges() {
  const [open, setOpen] = useState<number | null>(null);
  const b = open === null ? null : BADGES[open];
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {BADGES.map((x, i) => {
          const Icon = x.icon;
          return <button key={x.label} type="button" className={`${x.color} rounded-2xl border border-foreground/5 p-3 text-left text-feature-foreground shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]`} onClick={() => setOpen(i)}><Icon className="size-5" aria-hidden="true" /><span className="mt-2 block text-sm font-black">{x.label}</span><span className="mt-0.5 block text-xs opacity-75">{x.note}</span></button>;
        })}
      </div>
      {b && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-5" onClick={() => setOpen(null)} role="dialog" aria-modal="true" aria-labelledby="feature-title">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 text-card-foreground shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 id="feature-title" className="font-display text-lg font-bold text-primary">{b.label}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{b.text}</p>
            <button type="button" className="mt-4 w-full rounded-lg bg-primary py-2 font-semibold text-primary-foreground" onClick={() => setOpen(null)}>Got it</button>
          </div>
        </div>
      )}
    </>
  );
}
