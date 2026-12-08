import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Advertiser sign in — TravelogueX" },
      { name: "description", content: "Sign in or create a TravelogueX advertiser account." },
    ],
  }),
  component: AuthPage,
});

const GoogleG = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "up") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/partner-portal` },
      });
      if (error) setMsg(error.message);
      else if (!data.session) setMsg("Check your inbox and confirm your email, then sign in.");
      else navigate({ to: "/partner-portal" });
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg(error.message);
      else navigate({ to: "/partner-portal" });
    }
    setBusy(false);
  }
  async function google() {
    // Google must be enabled in Supabase (Authentication > Providers) with your own OAuth client.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/partner-portal` },
    });
    if (error) setMsg(error.message);
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="food-container grid items-center gap-10 py-14 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            TravelogueX Partner Portal
          </p>
          <h1 className="mt-3 text-4xl font-bold">Put your stamp on the journey.</h1>
          <p className="mt-4 max-w-md text-muted-foreground">
            Create an advertiser account, design your ad, pay and go live in minutes. Campaigns
            start, renew and stop on their own.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-6">
          <h2 className="text-2xl">{mode === "up" ? "Create advertiser account" : "Sign in"}</h2>
          <div className="mt-5 grid gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={google}
              className="border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] hover:bg-[#FFFFFF]/90 hover:text-[#1F1F1F]"
            >
              <GoogleG /> Continue with Google
            </Button>
          </div>
          <p className="my-4 text-center text-xs text-muted-foreground">or with email</p>
          <form onSubmit={submit} className="grid gap-3">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {msg && (
              <p role="status" className="text-sm text-primary">
                {msg}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {mode === "up" ? "Create account" : "Sign in"}
            </Button>
          </form>
          <button
            type="button"
            className="mt-4 text-sm text-muted-foreground underline"
            onClick={() => setMode(mode === "up" ? "in" : "up")}
          >
            {mode === "up" ? "Already registered? Sign in" : "New advertiser? Create an account"}
          </button>
          <p className="mt-4 text-xs text-muted-foreground">
            One TravelogueX account works everywhere: the same email and password sign you in to the
            Partner Portal and to{" "}
            <Link to="/partnerships/auth" className="underline">
              Partnerships
            </Link>
            .{" "}
            <Link to="/partnerships/auth" className="underline">
              Forgot your password?
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
