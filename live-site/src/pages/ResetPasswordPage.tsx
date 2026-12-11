import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, CheckCircle2, AlertTriangle, Eye, EyeOff, Mail, ArrowLeft, Copy, ChevronDown, ShieldCheck } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import DependencyDiagnostics from "@/components/DependencyDiagnostics";
import {
  generateSupportId,
  trackResetPasswordEvent,
  type ResetPasswordOutcome,
} from "@/lib/resetPasswordTracking";
import { PASSWORD_RESET_REDIRECT_URL } from "@/lib/authConfig";
import { SITE_URL } from "@/lib/siteUrl";

const SITE_HOST = new URL(SITE_URL).host;
import {
  clearRecoveryLockout,
  INITIAL_LOCATION_SEARCH,
  INITIAL_LOCATION_HASH,
  RECOVERY_FLAG,
} from "@/lib/recoveryLockout";

type Status = "verifying" | "ready" | "invalid" | "submitting" | "success";

/**
 * Why the reset link couldn't be used:
 *  - "expired"  → Supabase returned otp_expired / similar, or the link's TTL has passed
 *  - "consumed" → link was already used (one-shot tokens) or session was rotated mid-flow
 *  - "missing"  → user landed on /reset-password without any recovery indicator at all
 *  - "unknown"  → catch-all for unexpected errors so we still show actionable UI
 */
type InvalidReason = "expired" | "consumed" | "missing" | "unknown";

const ResetPasswordPage = () => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<Status>("verifying");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [invalidReason, setInvalidReason] = useState<InvalidReason>("unknown");
  const [supportId, setSupportId] = useState<string | null>(null);
  const [resendEmail, setResendEmail] = useState("");
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [showResendOnReady, setShowResendOnReady] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Hold the most recent error context so it can be attached to follow-up
  // tracking events (resend attempts, etc.) without re-deriving it.
  const errorContextRef = useRef<Record<string, unknown> | null>(null);
  // Tracks whether the password was successfully updated, so the unmount
  // cleanup knows NOT to sign out (the success path already handles that).
  const completedRef = useRef(false);

  const markInvalid = (
    reason: InvalidReason,
    message: string,
    context: Record<string, unknown> = {}
  ) => {
    const id = generateSupportId();
    setSupportId(id);
    setInvalidReason(reason);
    setErrorMessage(message);
    setStatus("invalid");
    errorContextRef.current = { reason, ...context };
    const outcomeMap: Record<InvalidReason, ResetPasswordOutcome> = {
      expired: "verify_invalid_expired",
      consumed: "verify_invalid_consumed",
      missing: "verify_invalid_missing",
      unknown: "verify_invalid_unknown",
    };
    trackResetPasswordEvent(outcomeMap[reason], {
      supportId: id,
      context: { reason, message, ...context },
    });
  };

  const copySupportId = async () => {
    if (!supportId) return;
    try {
      await navigator.clipboard.writeText(supportId);
      toast({ title: "Support ID copied", description: supportId });
    } catch {
      toast({ title: "Couldn't copy — please write it down", description: supportId });
    }
  };

  // Detect recovery link validity. Supabase emits PASSWORD_RECOVERY when the
  // recovery token in the URL hash is parsed successfully (legacy flow), or
  // SIGNED_IN after the PKCE `?code=` is exchanged (modern flow). Either way,
  // the user must NOT be considered "logged in" until they explicitly set a
  // new password — we mark this page as a recovery context and block redirects.
  useEffect(() => {
    // IMPORTANT: read the recovery flag BEFORE we set it ourselves below.
    // The flag counts as a recovery indicator only when an upstream guard
    // (enforceRecoveryLockout in main.tsx) set it before mount — that proves
    // the user landed here from a recovery URL even if Supabase has already
    // stripped the hash. If we read it after self-setting, the check would
    // be circular and break the "no indicator" fallback.
    const flagSetByUpstreamGuard =
      sessionStorage.getItem(RECOVERY_FLAG) === "1";

    sessionStorage.setItem(RECOVERY_FLAG, "1");

    // CRITICAL: Read the URL from the module-load snapshot, NOT from
    // `window.location` directly. Supabase JS auto-detects legacy
    // implicit-flow recovery links and strips the hash from the URL as
    // soon as the session has been parsed — that race can finish before
    // this effect runs, leaving `window.location.hash` empty even though
    // the user genuinely arrived from a recovery email.
    const liveSearch = window.location.search;
    const liveHash = window.location.hash;
    const searchStr = INITIAL_LOCATION_SEARCH || liveSearch;
    const hashStr = INITIAL_LOCATION_HASH || liveHash;

    const hash = hashStr.startsWith("#") ? hashStr.substring(1) : hashStr;
    const hashParams = new URLSearchParams(hash);
    const errorCode = hashParams.get("error_code") || hashParams.get("error");
    const errorDesc = hashParams.get("error_description");

    const queryParams = new URLSearchParams(searchStr);
    const hasPkceCode = queryParams.has("code");
    const hashType = hashParams.get("type");
    const hasLegacyRecoveryHash =
      hashType === "recovery" || hashParams.has("access_token");
    const hasRecoveryIndicator =
      hasPkceCode || hasLegacyRecoveryHash || flagSetByUpstreamGuard;

    trackResetPasswordEvent("verify_started", {
      context: {
        hasPkceCode,
        hasLegacyRecoveryHash,
        flagSetByUpstreamGuard,
        hashAlreadyConsumed: Boolean(INITIAL_LOCATION_HASH) && !liveHash,
        hasErrorCode: Boolean(errorCode),
        errorCode: errorCode ?? undefined,
      },
    });

    if (errorCode) {
      const { reason, message } = classifyHashError(errorCode, errorDesc);
      markInvalid(reason, message, {
        errorCode,
        errorDescription: errorDesc ?? undefined,
        source: "url_hash",
      });
      return;
    }

    let resolved = false;

    // Auto-redirect helper: when recovery session is confirmed, send the user
    // straight to the dashboard's password card. The recovery flag stays set
    // so the dashboard knows to enforce password change before allowing
    // navigation elsewhere (see PasswordChangeCard `mustChange` mode).
    const goToDashboard = () => {
      // Mark as completed so the unmount cleanup does NOT sign out the
      // recovery session — the dashboard now owns it.
      completedRef.current = true;
      navigate("/dashboard?focus=password", { replace: true });
    };

    const markReady = (source: string, extra: Record<string, unknown> = {}) => {
      if (resolved) return;
      resolved = true;
      setStatus("ready");
      trackResetPasswordEvent("verify_ready", {
        context: { source, hasPkceCode, hasLegacyRecoveryHash, flagSetByUpstreamGuard, ...extra },
      });
      // Pass-through: skip the in-page form and route the user straight to
      // the dashboard's password card.
      goToDashboard();
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || (hasRecoveryIndicator && event === "SIGNED_IN")) {
        markReady(`auth_event:${event}`);
      }
    });

    // Fast path: if Supabase has already finished consuming the recovery
    // link by the time we mount, the session will be there immediately and
    // no further auth event will fire. Check getSession() right away
    // instead of waiting for the 4-second fallback.
    void supabase.auth.getSession().then(({ data }) => {
      if (resolved) return;
      if (data.session && hasRecoveryIndicator) {
        markReady("immediate_session");
      }
    });

    // Safety-net fallback: if neither path resolved within 4s, classify it.
    const timeout = window.setTimeout(async () => {
      if (resolved) return;
      const { data } = await supabase.auth.getSession();
      if (data.session && hasRecoveryIndicator) {
        markReady("fallback_session");
      } else if (data.session && !hasRecoveryIndicator) {
        markInvalid(
          "missing",
          "We couldn't find a password reset link in this URL. If you meant to reset your password, request a new email below.",
          { source: "fallback_no_indicator_with_session" }
        );
      } else if (hasRecoveryIndicator) {
        markInvalid(
          "consumed",
          "This reset link couldn't be validated. It may have already been used or opened in a different browser. Reset links work only once and only in the browser that requested them.",
          { source: "fallback_indicator_no_session", hasPkceCode, hasLegacyRecoveryHash, flagSetByUpstreamGuard }
        );
      } else {
        markInvalid(
          "missing",
          "This page was opened without a valid password reset link. Use the form below to request a new one.",
          { source: "fallback_no_indicator_no_session" }
        );
      }
    }, 4000);

    return () => {
      subscription.unsubscribe();
      window.clearTimeout(timeout);
      // Pass-through case: when we redirected to /dashboard?focus=password,
      // KEEP the recovery flag so DashboardPage can enter recovery-lock mode
      // and force the user to change their password before doing anything
      // else. PasswordChangeCard clears the flag on successful update.
      if (completedRef.current) {
        return;
      }
      const stillInRecovery =
        sessionStorage.getItem(RECOVERY_FLAG) === "1";
      sessionStorage.removeItem(RECOVERY_FLAG);
      // If the user navigates away from /reset-password without completing
      // the password update, drop the temporary recovery session so they are
      // NOT auto-signed-in elsewhere in the app.
      if (stillInRecovery) {
        void supabase.auth.signOut();
      }
    };
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || password.length < 8) {
      toast({ title: "Password must be at least 8 characters", variant: "destructive" });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    setStatus("submitting");
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      const msg = friendlyUpdateError(error.message);
      toast({ title: "Could not update password", description: msg, variant: "destructive" });
      if (/session|expired|jwt/i.test(error.message)) {
        const reason: InvalidReason = /expired/i.test(error.message) ? "expired" : "consumed";
        markInvalid(reason, msg, { source: "submit_failure", rawMessage: error.message });
        trackResetPasswordEvent("submit_error_session", {
          context: { reason, rawMessage: error.message },
        });
      } else {
        setErrorMessage(msg);
        setStatus("ready");
        trackResetPasswordEvent("submit_error_other", {
          context: { rawMessage: error.message },
        });
      }
      return;
    }

    setStatus("success");
    completedRef.current = true;
    trackResetPasswordEvent("submit_success");
    toast({
      title: "Password updated",
      description: "You're signed in — redirecting you to your account.",
    });
    // Guarded clear: only succeeds because we're on /reset-password (an
    // allowlisted route). Any other call site would be denied — see
    // RECOVERY_CLEAR_ALLOWLIST in src/lib/recoveryLockout.ts.
    clearRecoveryLockout(window.location.pathname);
    // Auto-login redirect: the recovery flow already established a valid
    // session via `updateUser`, so we keep the user signed in and route them
    // straight into the dashboard's password section. The `?focus=password`
    // query param tells DashboardPage to scroll/highlight that card so the
    // user lands exactly where they expect after clicking the email link.
    window.setTimeout(
      () => navigate("/dashboard?focus=password", { replace: true }),
      1200
    );
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResendError(null);
    const email = resendEmail.trim();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      setResendError("Please enter a valid email address.");
      return;
    }
    setResendLoading(true);
    trackResetPasswordEvent("resend_attempted", {
      supportId: supportId ?? undefined,
      context: { invalidReason, ...(errorContextRef.current ?? {}) },
    });
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: PASSWORD_RESET_REDIRECT_URL,
    });
    setResendLoading(false);
    if (error) {
      const friendly = friendlyResendError(error.message);
      setResendError(friendly);
      toast({
        title: "Could not send reset link",
        description: friendly,
        variant: "destructive",
      });
      trackResetPasswordEvent("resend_error", {
        supportId: supportId ?? undefined,
        context: { rawMessage: error.message, invalidReason },
      });
      return;
    }
    setResendSent(true);
    trackResetPasswordEvent("resend_success", {
      supportId: supportId ?? undefined,
      context: { invalidReason },
    });
    toast({
      title: "Reset link sent",
      description: "Check your inbox (and spam folder) for a new password reset email.",
    });
  };

  // When we're still verifying, render nothing — a recovery link will
  // redirect to /dashboard?focus=password within a tick, and showing any
  // intermediate UI causes a visible flash. If verification ultimately
  // fails, the status will flip to "invalid" and the error UI renders.
  if (status === "verifying") {
    return <div className="min-h-screen bg-background" aria-hidden="true" />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center py-12 px-4 gap-4">
        <div className="bg-card border border-border rounded-lg p-8 w-full max-w-sm">
          {/* "verifying" state is handled above with an early return */}

          {status === "invalid" && (
            <>
              <div className="flex flex-col items-center text-center mb-4">
                <div className="h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center mb-3">
                  <AlertTriangle className="h-6 w-6 text-destructive" />
                </div>
                <h1 className="font-display text-xl font-bold text-foreground mb-1">
                  {invalidTitle(invalidReason)}
                </h1>
                <p className="text-xs text-muted-foreground font-body mt-1 leading-relaxed">
                  {invalidSubtitle(invalidReason)}
                </p>
              </div>

              <Alert variant="destructive" className="mb-4">
                <AlertDescription className="text-xs font-body">{errorMessage}</AlertDescription>
              </Alert>

              {resendSent ? (
                <Alert className="mb-4 border-accent/40 bg-accent/5">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  <AlertDescription className="text-xs font-body text-foreground">
                    A new reset link has been sent to <strong>{resendEmail}</strong>. Check your
                    inbox and spam folder — links expire after a short time.
                  </AlertDescription>
                </Alert>
              ) : (
                <form onSubmit={handleResend} className="space-y-3 mb-3" noValidate>
                  <div>
                    <Label htmlFor="resendEmail" className="text-xs font-medium">
                      Email address
                    </Label>
                    <Input
                      id="resendEmail"
                      type="email"
                      value={resendEmail}
                      onChange={(e) => {
                        setResendEmail(e.target.value);
                        if (resendError) setResendError(null);
                      }}
                      placeholder="you@example.com"
                      className="mt-1 font-body"
                      autoComplete="email"
                      disabled={resendLoading}
                      aria-invalid={Boolean(resendError)}
                      aria-describedby={resendError ? "resend-error" : undefined}
                    />
                    {resendError && (
                      <p
                        id="resend-error"
                        className="text-xs text-destructive mt-1 font-body"
                        role="alert"
                      >
                        {resendError}
                      </p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    disabled={resendLoading}
                    className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body"
                  >
                    {resendLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Sending…
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4 mr-2" />
                        Send a new reset link
                      </>
                    )}
                  </Button>
                </form>
              )}

              <Button
                asChild
                variant="ghost"
                className="w-full font-body text-muted-foreground hover:text-foreground"
              >
                <Link to="/login">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to sign in
                </Link>
              </Button>

              {supportId && (
                <div
                  className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between gap-2"
                  data-testid="support-id-row"
                >
                  <div className="text-[11px] text-muted-foreground font-body leading-tight">
                    <span className="block">Need help? Quote this support ID:</span>
                    <code
                      className="inline-block mt-0.5 font-mono text-foreground tracking-wider"
                      aria-label={`Support ID ${supportId}`}
                    >
                      {supportId}
                    </code>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={copySupportId}
                    className="h-8 px-2 text-[11px] font-body text-muted-foreground hover:text-foreground shrink-0"
                    aria-label="Copy support ID"
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    Copy
                  </Button>
                </div>
              )}
            </>
          )}

          {status === "success" && (
            <div className="flex flex-col items-center text-center py-4">
              <div className="h-12 w-12 rounded-full bg-accent/10 flex items-center justify-center mb-3">
                <CheckCircle2 className="h-6 w-6 text-accent" />
              </div>
              <h1 className="font-display text-xl font-bold text-foreground mb-1">Password Updated</h1>
              <p className="text-sm text-muted-foreground font-body mb-5">
                You're signed in. Taking you to your account…
              </p>
              <Button asChild className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body">
                <Link to="/dashboard?focus=password">Go to my account</Link>
              </Button>
            </div>
          )}

          {(status === "ready" || status === "submitting") && (
            <>
              <Alert className="mb-4 border-accent/40 bg-accent/5">
                {status === "submitting" ? (
                  <Loader2 className="h-4 w-4 text-accent animate-spin" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-accent" />
                )}
                <AlertDescription className="text-xs font-body text-foreground leading-relaxed">
                  {status === "submitting" ? (
                    <>
                      <strong>Updating your password — please wait.</strong> Do
                      NOT refresh, close, or navigate away from this tab. This
                      usually takes just a few seconds. You'll be taken to your
                      account as soon as it completes.
                    </>
                  ) : (
                    <>
                      <strong>Don't refresh this page.</strong> Reset links can
                      only be used once — refreshing will invalidate it. After
                      you update your password, you'll be signed in and taken
                      straight to <strong>your account</strong>.
                    </>
                  )}
                </AlertDescription>
              </Alert>
              <h1 className="font-display text-xl font-bold text-foreground mb-1">Set New Password</h1>
              <p className="text-sm text-muted-foreground font-body mb-6">
                Choose a strong password — at least 8 characters.
              </p>
              {errorMessage && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription className="text-xs font-body">{errorMessage}</AlertDescription>
                </Alert>
              )}
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <Label htmlFor="password" className="text-xs font-medium">New Password</Label>
                  <div className="relative mt-1">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="New password"
                      className="font-body pr-10"
                      autoComplete="new-password"
                      disabled={status === "submitting"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <Label htmlFor="confirmPassword" className="text-xs font-medium">Confirm Password</Label>
                  <Input
                    id="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="mt-1 font-body"
                    autoComplete="new-password"
                    disabled={status === "submitting"}
                  />
                  {confirmPassword && password !== confirmPassword && (
                    <p className="text-xs text-destructive mt-1 font-body">Passwords don't match</p>
                  )}
                </div>
                <Button
                  type="submit"
                  disabled={status === "submitting"}
                  className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body"
                >
                  {status === "submitting" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Updating…
                    </>
                  ) : (
                    "Update Password"
                  )}
                </Button>
                {status === "submitting" && (
                  <p
                    className="text-xs font-body text-muted-foreground text-center leading-relaxed"
                    role="status"
                    aria-live="polite"
                  >
                    Securely saving your new password… please keep this tab open
                    until you're redirected.
                  </p>
                )}
              </form>

              <div className="mt-5 pt-4 border-t border-border/50">
                {!showResendOnReady && !resendSent && (
                  <button
                    type="button"
                    onClick={() => setShowResendOnReady(true)}
                    className="text-xs font-body text-muted-foreground hover:text-foreground underline underline-offset-2"
                    disabled={status === "submitting"}
                  >
                    Need a fresh reset link instead?
                  </button>
                )}

                {resendSent && (
                  <Alert className="border-accent/40 bg-accent/5">
                    <CheckCircle2 className="h-4 w-4 text-accent" />
                    <AlertDescription className="text-xs font-body text-foreground">
                      A new reset link has been sent to <strong>{resendEmail}</strong>. Check your
                      inbox and spam folder.
                    </AlertDescription>
                  </Alert>
                )}

                {showResendOnReady && !resendSent && (
                  <form onSubmit={handleResend} className="space-y-3" noValidate>
                    <p className="text-xs text-muted-foreground font-body">
                      Enter your email and we'll send you a new password reset link.
                    </p>
                    <div>
                      <Label htmlFor="resendEmailReady" className="text-xs font-medium">
                        Email address
                      </Label>
                      <Input
                        id="resendEmailReady"
                        type="email"
                        value={resendEmail}
                        onChange={(e) => {
                          setResendEmail(e.target.value);
                          if (resendError) setResendError(null);
                        }}
                        placeholder="you@example.com"
                        className="mt-1 font-body"
                        autoComplete="email"
                        disabled={resendLoading}
                        aria-invalid={Boolean(resendError)}
                        aria-describedby={resendError ? "resend-error-ready" : undefined}
                      />
                      {resendError && (
                        <p
                          id="resend-error-ready"
                          className="text-xs text-destructive mt-1 font-body"
                          role="alert"
                        >
                          {resendError}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="submit"
                        disabled={resendLoading}
                        className="flex-1 bg-accent text-accent-foreground hover:bg-gold-dark font-body"
                      >
                        {resendLoading ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            Sending…
                          </>
                        ) : (
                          <>
                            <Mail className="h-4 w-4 mr-2" />
                            Send link
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setShowResendOnReady(false);
                          setResendError(null);
                        }}
                        disabled={resendLoading}
                        className="font-body"
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </>
          )}
        </div>

        <Collapsible className="w-full max-w-sm">
          <div className="bg-card/60 border border-border/60 rounded-lg overflow-hidden">
            <CollapsibleTrigger className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left hover:bg-muted/40 transition-colors group">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="h-4 w-4 text-accent shrink-0" />
                <span className="text-xs font-body font-medium text-foreground truncate">
                  Verify your reset email link
                </span>
              </div>
              <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 transition-transform group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-4 pt-1 text-xs font-body text-muted-foreground leading-relaxed space-y-2">
                <p>Before clicking the link in your email, confirm it points to the right place:</p>
                <ol className="space-y-2 list-decimal list-inside marker:text-accent">
                  <li>
                    The link domain should be{" "}
                    <code className="font-mono text-foreground bg-muted/50 px-1 py-0.5 rounded">
                      {SITE_HOST}
                    </code>{" "}
                    — not a preview URL.
                  </li>
                  <li>
                    The path should end in{" "}
                    <code className="font-mono text-foreground bg-muted/50 px-1 py-0.5 rounded">
                      /reset-password
                    </code>{" "}
                    (it may include{" "}
                    <code className="font-mono text-foreground bg-muted/50 px-1 py-0.5 rounded">
                      ?code=…
                    </code>{" "}
                    or a{" "}
                    <code className="font-mono text-foreground bg-muted/50 px-1 py-0.5 rounded">
                      #access_token=…
                    </code>{" "}
                    fragment).
                  </li>
                  <li>
                    Open the link in the <strong className="text-foreground">same browser</strong>{" "}
                    you used to request it. Reset links work only once.
                  </li>
                  <li>
                    If you land on a preview URL or see "link expired", request a fresh
                    link below — older emails may use an outdated domain.
                  </li>
                </ol>
              </div>
            </CollapsibleContent>
          </div>
        </Collapsible>

        <DependencyDiagnostics />
      </div>
    </div>
  );
};

function classifyHashError(
  code: string,
  description?: string | null
): { reason: InvalidReason; message: string } {
  const c = code.toLowerCase();
  const desc = description ? decodeURIComponent(description.replace(/\+/g, " ")) : "";

  if (c.includes("expired") || c === "otp_expired") {
    return {
      reason: "expired",
      message:
        "This reset link has expired. Reset links are only valid for a short time — request a new one to continue.",
    };
  }
  if (c === "access_denied" || /already.*used|consumed/i.test(desc)) {
    return {
      reason: "consumed",
      message:
        "This reset link has already been used. Each link can only be used once — request a new one if you still need to change your password.",
    };
  }
  if (c.includes("invalid")) {
    return {
      reason: "consumed",
      message:
        "This reset link is no longer valid. It may have been used, replaced by a newer link, or opened in a different browser.",
    };
  }
  return {
    reason: "unknown",
    message: desc || "We couldn't verify this reset link. Please request a new one below.",
  };
}

function invalidTitle(reason: InvalidReason): string {
  switch (reason) {
    case "expired":
      return "Reset link expired";
    case "consumed":
      return "Reset link already used";
    case "missing":
      return "No reset link detected";
    default:
      return "Reset link couldn't be used";
  }
}

function invalidSubtitle(reason: InvalidReason): string {
  switch (reason) {
    case "expired":
      return "Reset links are only valid for a short window for security reasons.";
    case "consumed":
      return "Each reset link can only be used once and only in the browser that requested it.";
    case "missing":
      return "You arrived at this page without a recovery link in the URL.";
    default:
      return "Something prevented us from validating your reset link.";
  }
}

function friendlyUpdateError(message: string): string {
  if (/same.*password|new password should be different/i.test(message)) {
    return "Your new password must be different from your current password.";
  }
  if (/weak|short|at least/i.test(message)) {
    return "Please choose a stronger password (at least 8 characters).";
  }
  if (/session|jwt|expired/i.test(message)) {
    return "Your reset session has expired. Please request a new reset link.";
  }
  return message;
}

function friendlyResendError(message: string): string {
  if (/rate.?limit|too many|429/i.test(message)) {
    return "Too many requests. Please wait a minute before trying again.";
  }
  if (/invalid.*email|not.*found/i.test(message)) {
    return "We couldn't find an account for that email. Double-check the address and try again.";
  }
  if (/network|fetch/i.test(message)) {
    return "Network error. Check your connection and try again.";
  }
  return message || "Something went wrong. Please try again in a moment.";
}

export default ResetPasswordPage;
