import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Lock,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  Mail,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import {
  RECOVERY_FLAG,
  clearRecoveryLockout,
} from "@/lib/recoveryLockout";
import { POST_PASSWORD_RESET_REDIRECT_URL } from "@/lib/authConfig";

interface PasswordChangeCardProps {
  /**
   * When true, the card auto-scrolls into view, opens highlighted, and focuses
   * the new-password field. Used by the post-reset auto-login redirect from
   * /reset-password → /dashboard?focus=password so the user lands directly in
   * this section.
   */
  autoFocus?: boolean;
}

/**
 * Persistent redirect-lock flag.
 *
 * Set the moment a recovery-mode password reset succeeds so that any
 * refresh, back-navigation, or component remount during the 3-second
 * redirect window restores the locked/loading state instead of showing
 * an editable form. This prevents accidental duplicate password updates
 * while the browser is on its way to traveloguex.com.
 *
 * The value stores the expiry epoch (ms) — anything older than the TTL
 * is treated as stale (e.g. user dismissed the redirect by closing the
 * tab and came back hours later) and ignored.
 */
const REDIRECT_LOCK_KEY = "password-reset-redirecting-until";
const REDIRECT_LOCK_TTL_MS = 15_000;

const isRedirectLockActive = (): boolean => {
  if (typeof sessionStorage === "undefined") return false;
  const raw = sessionStorage.getItem(REDIRECT_LOCK_KEY);
  if (!raw) return false;
  const until = Number(raw);
  if (!Number.isFinite(until) || Date.now() > until) {
    sessionStorage.removeItem(REDIRECT_LOCK_KEY);
    return false;
  }
  return true;
};

const setRedirectLock = () => {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.setItem(
    REDIRECT_LOCK_KEY,
    String(Date.now() + REDIRECT_LOCK_TTL_MS)
  );
};

const clearRedirectLock = () => {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.removeItem(REDIRECT_LOCK_KEY);
};

type Strength = { score: 0 | 1 | 2 | 3 | 4; label: string; tone: string };

const evaluateStrength = (pw: string): Strength => {
  if (!pw) return { score: 0, label: "", tone: "" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  const map: Record<number, Strength> = {
    0: { score: 0, label: "Too short", tone: "bg-destructive" },
    1: { score: 1, label: "Weak", tone: "bg-destructive" },
    2: { score: 2, label: "Fair", tone: "bg-amber-500" },
    3: { score: 3, label: "Strong", tone: "bg-accent" },
    4: { score: 4, label: "Very strong", tone: "bg-accent" },
  };
  return map[Math.min(score, 4) as 0 | 1 | 2 | 3 | 4];
};

const PasswordChangeCard = ({ autoFocus = false }: PasswordChangeCardProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  // Initialize from sessionStorage so a refresh / back-navigation that lands
  // back on this card during the redirect window keeps the form locked
  // instead of flashing the editable form. The flag is set the moment the
  // recovery reset succeeds and is cleared by the redirect (or after a
  // safety TTL — see below).
  const [redirecting, setRedirecting] = useState(() => isRedirectLockActive());
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  // `mustChange` = the user arrived here via the recovery-link auto-redirect
  // (recovery flag still set in sessionStorage). In this mode the password
  // change is REQUIRED — leaving without updating signs the user out so the
  // recovery session can't be reused for general browsing.
  const [mustChange, setMustChange] = useState(false);
  // Track completion so the unmount cleanup does NOT sign the user out after
  // a successful update.
  const completedRef = useRef(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Rehydrated redirect lock: if we reload/back-navigate during the redirect
  // window, the form is already locked from initial state — but we still need
  // to fire the deferred redirect, otherwise the user is stuck on the
  // loading panel until the TTL expires. Mark as completed too so the
  // recovery-mode unmount cleanup doesn't sign them out before the redirect
  // lands them on the public domain.
  useEffect(() => {
    if (!redirecting) return;
    completedRef.current = true;
    const timer = window.setTimeout(() => {
      window.location.replace(POST_PASSWORD_RESET_REDIRECT_URL);
    }, 600);
    return () => window.clearTimeout(timer);
    // Run only on mount — the value is set once via the lazy initializer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Detect recovery-mode on mount: only when the dashboard explicitly asked us
  // to focus (?focus=password) AND the recovery flag is set.
  useEffect(() => {
    if (!autoFocus) return;
    const flagSet =
      typeof sessionStorage !== "undefined" &&
      sessionStorage.getItem(RECOVERY_FLAG) === "1";
    if (flagSet) setMustChange(true);
  }, [autoFocus]);

  // Enforce password change while in recovery mode:
  //  - Warn the user before they navigate away (reload, close tab, back/forward)
  //  - On unmount without completion, sign out so the recovery session ends
  useEffect(() => {
    if (!mustChange) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (completedRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      // If the component unmounts (route change) without completing the
      // password update, end the recovery session so it can't be reused.
      if (!completedRef.current) {
        try {
          sessionStorage.removeItem(RECOVERY_FLAG);
        } catch {
          /* ignore */
        }
        void supabase.auth.signOut();
      }
    };
  }, [mustChange]);

  useEffect(() => {
    if (!autoFocus) return;
    const id = window.requestAnimationFrame(() => {
      // Guard scrollIntoView for environments (jsdom, older browsers) that
      // don't implement it — auto-focus is a nice-to-have, not a hard req.
      if (typeof containerRef.current?.scrollIntoView === "function") {
        containerRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      inputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [autoFocus]);

  const strength = useMemo(() => evaluateStrength(password), [password]);
  const mismatch =
    confirmPassword.length > 0 && password !== confirmPassword;
  const matched =
    confirmPassword.length > 0 && password === confirmPassword && password.length >= 8;

  // Single source of truth for "form must be locked": either we're awaiting
  // the updateUser response (saving) or the post-success redirect window is
  // active (redirecting). Used to disable inputs and the submit button to
  // prevent duplicate reset submissions.
  const formLocked = saving || redirecting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Hard guard against duplicate submissions (rapid Enter presses, etc.)
    if (formLocked) return;
    if (!password || password.length < 8) {
      toast({
        title: "Password too short",
        description: "Use at least 8 characters.",
        variant: "destructive",
      });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) {
      toast({
        title: "Could not update password",
        description: error.message,
        variant: "destructive",
      });
      return;
    }
    completedRef.current = true;
    const wasRecovery = mustChange;

    // Recovery flow: show a 3-second success toast + in-card loading state
    // confirming the reset, then redirect to the custom domain home so the
    // user can sign in again with the new password.
    if (wasRecovery) {
      clearRecoveryLockout("/reset-password");
      // Persist the lock BEFORE flipping local state so a refresh during the
      // 3s toast window restores the locked view (no editable form flash).
      setRedirectLock();
      setRedirecting(true);
      toast({
        title: "You have Successfully Reset Your Password",
        description: "You may now login again. Thank you",
        duration: 3000,
      });
      window.setTimeout(() => {
        window.location.replace(POST_PASSWORD_RESET_REDIRECT_URL);
      }, 3000);
      return;
    }

    // Non-recovery flow: clear inputs, show success state, toast.
    setPassword("");
    setConfirmPassword("");
    setUpdatedAt(new Date());
    toast({
      title: "Password updated",
      description: "Your new password is now active.",
    });
  };

  const justUpdated = updatedAt !== null;
  const formattedTime = updatedAt
    ? updatedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <div
      ref={containerRef}
      id="password-section"
      className={`mt-4 bg-card border rounded-lg p-6 transition-colors ${
        autoFocus ? "border-accent/60 ring-1 ring-accent/30" : "border-border"
      }`}
    >
      <div className="flex items-center gap-2 mb-4">
        <div className="h-8 w-8 rounded-full bg-accent/10 flex items-center justify-center">
          <Lock className="h-4 w-4 text-accent" />
        </div>
        <div>
          <h2 className="font-display text-base font-bold text-foreground">
            Password
          </h2>
          <p className="text-xs text-muted-foreground font-body">
            {mustChange
              ? "Set a new password to finish your reset."
              : "Set a new password for your account."}
          </p>
        </div>
      </div>

      {/* Redirecting state — shown after a successful recovery-mode reset
          while the success toast is visible and we wait to redirect. */}
      {redirecting && (
        <div
          className="rounded-md border border-accent/40 bg-accent/5 p-6 flex flex-col items-center text-center"
          role="status"
          aria-live="polite"
        >
          <div className="h-10 w-10 rounded-full bg-accent/10 flex items-center justify-center mb-3">
            <Loader2 className="h-5 w-5 text-accent animate-spin" />
          </div>
          <p className="font-display text-sm font-semibold text-foreground mb-1">
            Password reset successful
          </p>
          <p className="text-xs text-muted-foreground font-body">
            Redirecting you to traveloguex.com…
          </p>
        </div>
      )}

      {/* Recovery-mode required banner — shown when user arrived via reset
          link and has not yet completed the change. Stronger wording than the
          default verification banner because navigation is restricted. */}
      {!redirecting && mustChange && !justUpdated && (
        <Alert
          variant="destructive"
          className="mb-4 border-destructive/40 bg-destructive/5"
        >
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="text-xs font-body">
            <span className="block font-semibold mb-1">
              Password change required to continue
            </span>
            <span className="block text-muted-foreground">
              You're signed in via your reset link. Update your password below
              before navigating elsewhere — leaving this page without updating
              will sign you out.
            </span>
          </AlertDescription>
        </Alert>
      )}

      {/* Signed-in verification banner — non-recovery autoFocus case. */}
      {!redirecting && autoFocus && !mustChange && !justUpdated && user && (
        <Alert className="mb-4 border-accent/40 bg-accent/5">
          <ShieldCheck className="h-4 w-4 text-accent" />
          <AlertDescription className="text-xs font-body text-foreground">
            <span className="block font-semibold text-foreground mb-1">
              Signed in via your reset link
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Mail className="h-3 w-3" />
              <span className="truncate">{user.email}</span>
            </span>
            <span className="block mt-1.5 text-muted-foreground">
              Choose a new password below to finish securing your account.
            </span>
          </AlertDescription>
        </Alert>
      )}

      {!redirecting && mustChange && !justUpdated && user && (
        <div className="mb-4 flex items-center gap-1.5 text-[11px] text-muted-foreground font-body">
          <Mail className="h-3 w-3" />
          <span className="truncate">{user.email}</span>
        </div>
      )}

      {justUpdated && (
        <Alert
          className="mb-4 border-accent/60 bg-accent/10"
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 className="h-4 w-4 text-accent" />
          <AlertDescription className="text-xs font-body text-foreground">
            <span className="block font-semibold text-foreground mb-1">
              Password updated successfully
            </span>
            <span className="block text-muted-foreground">
              Your new password is active as of {formattedTime}. Use it the next
              time you sign in — your current session stays active here.
            </span>
          </AlertDescription>
        </Alert>
      )}

      {!redirecting && (
      <form onSubmit={handleSubmit} className="space-y-3" noValidate aria-busy={formLocked}>
        <div>
          <Label htmlFor="new-password" className="text-xs font-medium">
            New password
          </Label>
          <div className="relative mt-1">
            <Input
              id="new-password"
              ref={inputRef}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              className="font-body pr-10"
              disabled={formLocked}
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
          {password.length > 0 && (
            <div className="mt-2 space-y-1">
              <div className="flex gap-1" aria-hidden="true">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      i <= strength.score ? strength.tone : "bg-muted"
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground font-body">
                Strength: <span className="text-foreground">{strength.label}</span>
              </p>
            </div>
          )}
        </div>

        <div>
          <Label htmlFor="confirm-password" className="text-xs font-medium">
            Confirm new password
          </Label>
          <Input
            id="confirm-password"
            type={showPassword ? "text" : "password"}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            autoComplete="new-password"
            className={`font-body mt-1 ${
              mismatch ? "border-destructive focus-visible:ring-destructive" : ""
            }`}
            disabled={formLocked}
            aria-invalid={mismatch}
            aria-describedby={mismatch ? "confirm-error" : undefined}
          />
          {mismatch && (
            <p
              id="confirm-error"
              className="text-[11px] text-destructive mt-1 font-body"
              role="alert"
            >
              Passwords don't match yet.
            </p>
          )}
          {matched && (
            <p className="text-[11px] text-accent mt-1 font-body flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" />
              Passwords match.
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={formLocked || !password || !confirmPassword || mismatch}
          className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Updating…
            </>
          ) : redirecting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Redirecting…
            </>
          ) : (
            "Update password"
          )}
        </Button>
      </form>
      )}
    </div>
  );
};

export default PasswordChangeCard;
