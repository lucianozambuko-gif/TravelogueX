import { useState } from "react";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Loader2, FlaskConical, AlertTriangle, ExternalLink } from "lucide-react";
import { PASSWORD_RESET_REDIRECT_URL } from "@/lib/authConfig";

/**
 * /dev/reset-test
 *
 * Local dev harness for the password reset flow. Lets you:
 *   1. Send a real reset email to any address (calls supabase.auth.resetPasswordForEmail)
 *   2. Paste the recovery link from the email and replay it against /reset-password
 *      (works whether the link uses the modern PKCE ?code=... or legacy #access_token=...)
 *   3. Inspect the current Supabase session to confirm sign-in succeeded
 *
 * This page is intentionally only mounted in dev (import.meta.env.DEV) so it
 * never ships to production. Visit /dev/reset-test in `npm run dev` to use.
 */
const DevResetTestPage = () => {
  const { toast } = useToast();

  // --- Step 1: send reset email ---
  const [sendEmail, setSendEmail] = useState("");
  const [sendLoading, setSendLoading] = useState(false);

  // --- Step 2: replay link ---
  const [pastedLink, setPastedLink] = useState("");
  const [replayLoading, setReplayLoading] = useState(false);
  const [replayError, setReplayError] = useState<string | null>(null);

  // --- Step 3: session inspection ---
  const [sessionInfo, setSessionInfo] = useState<string>("(not checked)");
  const [sessionLoading, setSessionLoading] = useState(false);

  if (!import.meta.env.DEV) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="flex-1 flex items-center justify-center py-12 px-4">
          <Alert className="max-w-md">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              The reset test harness is only available in development builds.
            </AlertDescription>
          </Alert>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendEmail) {
      toast({ title: "Enter an email address", variant: "destructive" });
      return;
    }
    setSendLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(sendEmail, {
      redirectTo: PASSWORD_RESET_REDIRECT_URL,
    });
    setSendLoading(false);
    if (error) {
      toast({ title: "Failed to send", description: error.message, variant: "destructive" });
    } else {
      toast({
        title: "Reset email sent",
        description: `Check ${sendEmail} for the recovery link, then paste it below.`,
      });
    }
  };

  const handleReplayLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setReplayError(null);
    const trimmed = pastedLink.trim();
    if (!trimmed) {
      toast({ title: "Paste a recovery link", variant: "destructive" });
      return;
    }

    setReplayLoading(true);
    try {
      const url = new URL(trimmed);

      // Modern PKCE flow: link has ?code=...
      const code = url.searchParams.get("code");
      // Legacy implicit flow: link has #access_token=...&refresh_token=...&type=recovery
      const hash = url.hash.startsWith("#") ? url.hash.slice(1) : url.hash;
      const hashParams = new URLSearchParams(hash);
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      const errorCode = hashParams.get("error_code") || hashParams.get("error");
      const errorDesc = hashParams.get("error_description");

      if (errorCode) {
        // Forward error params to /reset-password so it shows the invalid-link UI
        window.location.assign(`/reset-password#${hash}`);
        return;
      }

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
      } else if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error) throw error;
      } else {
        throw new Error(
          "Link doesn't contain a recovery code or tokens. Make sure you copied the full URL from the email."
        );
      }

      // Navigate to the real reset page with a synthetic recovery hash so the
      // PASSWORD_RECOVERY-driven UI activates the form state.
      window.location.assign(
        "/reset-password#access_token=replayed&refresh_token=replayed&type=recovery"
      );
    } catch (err: any) {
      const msg = err?.message || "Could not replay link";
      setReplayError(msg);
      toast({ title: "Replay failed", description: msg, variant: "destructive" });
    } finally {
      setReplayLoading(false);
    }
  };

  const handleInspectSession = async () => {
    setSessionLoading(true);
    const { data } = await supabase.auth.getSession();
    setSessionLoading(false);
    if (!data.session) {
      setSessionInfo("No active session.");
      return;
    }
    const s = data.session;
    setSessionInfo(
      JSON.stringify(
        {
          user_id: s.user.id,
          email: s.user.email,
          expires_at: s.expires_at ? new Date(s.expires_at * 1000).toISOString() : null,
          provider: s.user.app_metadata?.provider,
        },
        null,
        2
      )
    );
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSessionInfo("Signed out.");
    toast({ title: "Signed out" });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 container py-10 max-w-2xl">
        <div className="flex items-center gap-2 mb-2">
          <FlaskConical className="h-5 w-5 text-accent" />
          <h1 className="font-display text-2xl font-bold text-foreground">
            Password Reset Test Harness
          </h1>
        </div>
        <p className="text-sm text-muted-foreground font-body mb-6">
          Dev-only utility for simulating the full forgot-password → email link → set new password
          → sign in flow against this app.
        </p>

        <Alert className="mb-6">
          <AlertDescription className="text-xs font-body leading-relaxed">
            <strong>Flow:</strong> 1) Send a reset email to a real inbox. 2) Open the email, copy
            the entire reset link. 3) Paste it below to replay against this preview. 4) You'll land
            on <code className="font-mono">/reset-password</code>; set a new password. 5) Sign in
            on <Link to="/login" className="text-accent underline">/login</Link>.
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="send" className="w-full">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="send">1. Send</TabsTrigger>
            <TabsTrigger value="replay">2. Replay link</TabsTrigger>
            <TabsTrigger value="inspect">3. Inspect</TabsTrigger>
          </TabsList>

          {/* Step 1 */}
          <TabsContent value="send">
            <div className="bg-card border border-border rounded-lg p-6 mt-4">
              <h2 className="font-display text-base font-semibold text-foreground mb-3">
                Send a reset email
              </h2>
              <form onSubmit={handleSendReset} className="space-y-3">
                <div>
                  <Label htmlFor="send-email" className="text-xs font-medium">
                    Email address
                  </Label>
                  <Input
                    id="send-email"
                    type="email"
                    value={sendEmail}
                    onChange={(e) => setSendEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 font-body"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={sendLoading}
                  className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body"
                >
                  {sendLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Sending…
                    </>
                  ) : (
                    "Send reset email"
                  )}
                </Button>
              </form>
              <p className="text-xs text-muted-foreground font-body mt-3 leading-relaxed">
                The email's link will redirect to{" "}
                <code className="font-mono">{window.location.origin}/reset-password</code>.
              </p>
            </div>
          </TabsContent>

          {/* Step 2 */}
          <TabsContent value="replay">
            <div className="bg-card border border-border rounded-lg p-6 mt-4">
              <h2 className="font-display text-base font-semibold text-foreground mb-3">
                Replay a recovery link
              </h2>
              <form onSubmit={handleReplayLink} className="space-y-3">
                <div>
                  <Label htmlFor="pasted-link" className="text-xs font-medium">
                    Paste the full reset link from the email
                  </Label>
                  <Textarea
                    id="pasted-link"
                    value={pastedLink}
                    onChange={(e) => setPastedLink(e.target.value)}
                    placeholder="https://your-app.lovable.app/reset-password?code=... or #access_token=..."
                    className="mt-1 font-mono text-xs h-24"
                  />
                </div>
                {replayError && (
                  <Alert variant="destructive">
                    <AlertDescription className="text-xs font-body">{replayError}</AlertDescription>
                  </Alert>
                )}
                <Button
                  type="submit"
                  disabled={replayLoading}
                  className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body"
                >
                  {replayLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Replaying…
                    </>
                  ) : (
                    <>
                      Replay link → /reset-password
                      <ExternalLink className="h-3.5 w-3.5 ml-2" />
                    </>
                  )}
                </Button>
              </form>
              <p className="text-xs text-muted-foreground font-body mt-3 leading-relaxed">
                Supports both PKCE links (<code className="font-mono">?code=…</code>) and legacy
                links (<code className="font-mono">#access_token=…</code>). Error links
                (<code className="font-mono">error_code=otp_expired</code>) are forwarded so you
                can verify the invalid-link UI.
              </p>
            </div>
          </TabsContent>

          {/* Step 3 */}
          <TabsContent value="inspect">
            <div className="bg-card border border-border rounded-lg p-6 mt-4">
              <h2 className="font-display text-base font-semibold text-foreground mb-3">
                Current session
              </h2>
              <div className="flex gap-2 mb-3">
                <Button
                  type="button"
                  onClick={handleInspectSession}
                  disabled={sessionLoading}
                  variant="outline"
                  className="font-body"
                >
                  {sessionLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Refresh session info"
                  )}
                </Button>
                <Button
                  type="button"
                  onClick={handleSignOut}
                  variant="outline"
                  className="font-body"
                >
                  Sign out
                </Button>
                <Button asChild variant="outline" className="font-body">
                  <Link to="/login">Go to /login</Link>
                </Button>
              </div>
              <pre className="bg-muted text-foreground text-xs font-mono p-3 rounded overflow-auto max-h-64 border border-border">
                {sessionInfo}
              </pre>
              <p className="text-xs text-muted-foreground font-body mt-3 leading-relaxed">
                After completing /reset-password the user is signed out automatically. Confirm "No
                active session" here, then sign in with the new password to verify the full loop.
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </main>
      <SiteFooter />
    </div>
  );
};

export default DevResetTestPage;
