import { useState } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";
import { finishPendingProfile } from "@/lib/pendingProfile";
import { PASSWORD_RESET_REDIRECT_URL } from "@/lib/authConfig";

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();
  // /login?moved=1 (or /moved): members whose accounts came over from the old
  // TravelogueX site set their first password here, through the reset email.
  const movedMode = searchParams.get("moved") === "1";
  const [forgotMode, setForgotMode] = useState(movedMode);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  useEffect(() => {
    if (movedMode) setForgotMode(true);
  }, [movedMode]);
  // Shown under the form so a failed sign-in stays visible after the toast goes.
  const [signInError, setSignInError] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { user, isReady } = useAuth();

  // Read the optional return path the ProtectedRoute may have stored.
  const fromPath =
    (location.state as { from?: string } | null)?.from ?? null;
  const safeFrom =
    fromPath && fromPath.startsWith("/") && !fromPath.startsWith("//")
      ? fromPath
      : null;

  // Redirect already-authenticated users away from login page,
  // unless a password recovery is currently in progress.
  useEffect(() => {
    if (
      isReady &&
      user &&
      sessionStorage.getItem("password_recovery_in_progress") !== "1"
    ) {
      navigate(safeFrom ?? "/dashboard", { replace: true });
    }
  }, [isReady, user, navigate, safeFrom]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({ title: "Please fill in all fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    setSignInError(null);
    const { data: signInData, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error) {
      const friendly = /invalid login credentials/i.test(error.message)
        ? "That email and password don't match an account. Check both, or reset your password below. Moved from the old TravelogueX site? Set a new password first."
        : /email not confirmed/i.test(error.message)
          ? "Please confirm your email first. Check your inbox for the link we sent."
          : error.message;
      setSignInError(friendly);
      toast({ title: "Sign in failed", description: friendly, variant: "destructive" });
    } else {
      const user = signInData.user;
      if (user) {
        const { data: roleData } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .eq("role", "admin")
          .maybeSingle();
        if (roleData) {
          toast({ title: "Welcome back, Admin!" });
          navigate(safeFrom ?? "/admin");
          return;
        }

        const { data: memberData } = await supabase
          .from("members")
          .select("id, full_name, description, classifications")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!memberData && (await finishPendingProfile(user.id))) {
          toast({ title: "Welcome to TravelogueX!", description: "Your profile is ready." });
          navigate("/dashboard");
          return;
        }

        if (!memberData) {
          toast({ title: "Please complete your profile", description: "Set up your member profile to get started." });
          navigate("/complete-profile");
          return;
        }
      }
      toast({ title: "Signed in successfully" });
      navigate(safeFrom ?? "/dashboard");
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast({ title: "Please enter your email", variant: "destructive" });
      return;
    }
    setForgotLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: PASSWORD_RESET_REDIRECT_URL,
    });
    setForgotLoading(false);

    if (error) {
      const friendly = /rate limit|too many|seconds/i.test(error.message)
        ? "Too many links were asked for just now. Please wait a few minutes and try again."
        : error.message;
      toast({ title: "Could not send the link", description: friendly, variant: "destructive" });
    } else if (movedMode) {
      setLinkSent(true);
    } else {
      toast({ title: "Check your email", description: "A password reset link has been sent to your email." });
      setForgotMode(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="flex-1 flex items-center justify-center py-12">
        <div className="bg-card border border-border rounded-lg p-8 w-full max-w-sm">
          {forgotMode ? (
            <>
              <h1 className="font-display text-xl font-bold text-foreground mb-1">
                {movedMode ? "Welcome to the new TravelogueX" : "Reset Password"}
              </h1>
              {movedMode ? (
                <p className="text-sm text-muted-foreground font-body mb-6">
                  Your account, profile and trips have moved to our new site. Enter the email you used on the old site
                  and we'll send you a link to set a new password.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground font-body mb-6">
                  Enter your email and we'll send you a reset link.
                </p>
              )}
              {linkSent ? (
                <p role="status" className="rounded-md border border-border bg-muted/40 px-3 py-3 text-sm text-foreground font-body">
                  If that email has a TravelogueX account, a link to set your password is on its way. Check your spam
                  folder too. The link works once, so open the newest email.
                </p>
              ) : (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <Label htmlFor="email" className="text-xs font-medium">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 font-body"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body"
                >
                  {forgotLoading ? "Sending…" : movedMode ? "Send my link" : "Send Reset Link"}
                </Button>
              </form>
              )}
              <p className="text-xs text-muted-foreground text-center mt-4 font-body">
                <button onClick={() => { setForgotMode(false); setLinkSent(false); }} className="text-accent hover:underline">
                  Back to Sign In
                </button>
              </p>
            </>
          ) : (
            <>
              <h1 className="font-display text-xl font-bold text-foreground mb-1">Sign In</h1>
              <p className="text-sm text-muted-foreground font-body mb-6">
                Access your TravelogueX account.
              </p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="email" className="text-xs font-medium">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 font-body"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-xs font-medium">Password</Label>
                    <button
                      type="button"
                      onClick={() => setForgotMode(true)}
                      className="text-xs text-accent hover:underline font-body"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                    className="mt-1 font-body"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body"
                >
                  {loading ? "Signing in…" : "Sign In"}
                </Button>
                {signInError && (
                  <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive font-body">
                    {signInError}
                  </p>
                )}
              </form>
              <p className="text-xs text-muted-foreground text-center mt-4 font-body">
                Don't have an account?{" "}
                <Link to="/register" className="text-accent hover:underline">Register</Link>
              </p>
              <p className="text-xs text-muted-foreground text-center mt-2 font-body">
                Had an account on the old TravelogueX site?{" "}
                <Link to="/moved" className="text-accent hover:underline">Set your new password</Link>
              </p>
            </>
          )}
        </div>
      </div>

      <SiteFooter />
    </div>
  );
};

export default LoginPage;
