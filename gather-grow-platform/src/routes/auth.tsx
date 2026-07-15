import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { toast } from "sonner";
import { z } from "zod";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth")({
  ssr: false,
  component: AuthPage,
});

const emailSchema = z.string().trim().email("Enter a valid email");
const passwordSchema = z.string().min(8, "At least 8 characters").max(72);

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function handleGoogle() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) toast.error(result.error.message);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const em = emailSchema.safeParse(email);
    if (!em.success) errs.email = em.error.issues[0].message;
    const pw = passwordSchema.safeParse(password);
    if (!pw.success) errs.password = pw.error.issues[0].message;
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { company_name: companyName, contact_name: contactName },
          },
        });
        if (error) throw error;
        toast.success("Account created");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      if (/already/i.test(msg)) toast.error("An account with that email already exists.");
      else if (/invalid/i.test(msg)) toast.error("Invalid email or password.");
      else toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Left: form */}
      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-md space-y-8">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-brand ring-1 ring-brand flex items-center justify-center">
              <span className="text-brand-foreground font-semibold text-lg">C</span>
            </div>
            <span className="font-medium tracking-tight">Community Manager</span>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
              {mode === "signin" ? "Sign in" : "Partner registration"}
            </p>
            <h1 className="mt-3 font-serif text-4xl font-medium leading-tight">
              {mode === "signin" ? "Welcome back." : "Get your workspace."}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "signin"
                ? "Plan, schedule, and grow your community."
                : "Free to start. Upgrade when you're ready."}
            </p>
          </div>

          <button
            onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-2 border border-border bg-surface hover:bg-muted rounded-lg py-2.5 text-sm font-medium"
          >
            <GoogleIcon /> Continue with Google
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase tracking-widest">
              <span className="bg-background px-2 text-muted-foreground">or with email</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Company
                  </label>
                  <input
                    className="input mt-1.5"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Acme Inc."
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Your name
                  </label>
                  <input
                    className="input mt-1.5"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Alex Sterling"
                  />
                </div>
              </div>
            )}
            <div>
              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Email
              </label>
              <input
                type="email"
                className="input mt-1.5"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
              />
              {errors.email && <p className="mt-1 text-xs text-destructive">{errors.email}</p>}
            </div>
            <div>
              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Password
              </label>
              <input
                type="password"
                className="input mt-1.5"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-destructive">{errors.password}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-brand text-brand-foreground rounded-lg py-2.5 text-sm font-medium hover:brightness-110 disabled:opacity-60"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>

          <p className="text-sm text-muted-foreground">
            {mode === "signin" ? "New to Community Manager?" : "Already have an account?"}{" "}
            <button
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="text-foreground font-medium hover:underline"
            >
              {mode === "signin" ? "Register a partner" : "Sign in"}
            </button>
          </p>
        </div>
      </div>

      {/* Right: brand panel */}
      <div className="hidden lg:flex bg-zinc-950 text-zinc-100 items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_30%_20%,oklch(0.58_0.11_190/0.4),transparent_50%)]" />
        <div className="relative max-w-md space-y-8">
          <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-500">
            /workspace
          </p>
          <p className="font-serif text-4xl leading-tight">
            "We planned 240 posts across 8 channels last quarter — with two people."
          </p>
          <div className="flex items-center gap-3 pt-4 border-t border-zinc-800">
            <div className="size-8 rounded-full bg-brand" />
            <div>
              <p className="text-sm font-medium">Sarah Jenkins</p>
              <p className="text-xs text-zinc-500">Community Lead · Velocity Labs</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-8">
            {[
              { k: "12.8k", v: "members" },
              { k: "89.2k", v: "reach" },
              { k: "+12%", v: "growth" },
            ].map((s) => (
              <div key={s.v} className="border border-zinc-800 rounded-lg p-4">
                <p className="font-serif text-2xl">{s.k}</p>
                <p className="text-[10px] uppercase tracking-widest text-zinc-500">{s.v}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        .input { width: 100%; padding: 0.55rem 0.75rem; background: var(--surface); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.875rem; outline: none; }
        .input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px oklch(from var(--brand) l c h / 0.15); }
      `}</style>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}
