import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  detectRecoveryIndicator,
  INITIAL_LOCATION_SEARCH,
  INITIAL_LOCATION_HASH,
} from "@/lib/recoveryLockout";

const RECOVERY_FLAG = "password_recovery_in_progress";

/**
 * Guard for the /reset-password route.
 *
 * Allows the page to render whenever a recovery context is present, even if
 * the user already has an active Supabase session (PKCE links exchange the
 * code into a session before the page mounts). A recovery context is defined
 * as ANY of:
 *  - `password_recovery_in_progress` flag set in sessionStorage
 *  - URL contains a PKCE `?code=` query param
 *  - URL hash contains `type=recovery`, an `access_token`, or an `error_code`
 *  - The module-load URL snapshot contained any of the above (Supabase may
 *    have already stripped the hash by the time we read live `window.location`)
 *
 * If none of those are present AND the user is already authenticated, we
 * redirect them to the dashboard — they shouldn't be on this page.
 * Unauthenticated visitors with no recovery context are sent to /login.
 */
const RecoveryRouteGuard = ({ children }: { children: React.ReactNode }) => {
  const { user, isReady } = useAuth();
  const location = useLocation();

  // Detect recovery indicators ONCE on mount and lock the flag in immediately
  // so any subsequent auth state changes don't trigger redirects elsewhere.
  // Prefer the module-load snapshot (captured before Supabase had a chance
  // to strip the legacy `#access_token=...` hash) and fall back to the live
  // location if the snapshot is empty.
  const [hasRecoveryContext] = useState(() => {
    const searchStr =
      INITIAL_LOCATION_SEARCH ||
      location.search ||
      (typeof window !== "undefined" ? window.location.search : "");
    const hashStr =
      INITIAL_LOCATION_HASH ||
      location.hash ||
      (typeof window !== "undefined" ? window.location.hash : "");

    const flagSet =
      typeof sessionStorage !== "undefined" &&
      sessionStorage.getItem(RECOVERY_FLAG) === "1";

    // Use the shared detector so this guard recognises every URL variant
    // listed in the recoveryLockout JSDoc (PKCE, token_hash, legacy hash,
    // error redirects, etc.).
    return detectRecoveryIndicator(searchStr, hashStr) || flagSet;
  });

  useEffect(() => {
    if (hasRecoveryContext) {
      sessionStorage.setItem(RECOVERY_FLAG, "1");
    }
  }, [hasRecoveryContext]);

  // Wait for auth to resolve before deciding to redirect
  if (!isReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground font-body">Loading…</p>
      </div>
    );
  }

  // Recovery context present → always render the reset page, regardless of session
  if (hasRecoveryContext) {
    return <>{children}</>;
  }

  // No recovery context: signed-in users go to dashboard, others to login
  if (user) {
    return <Navigate to="/dashboard" replace state={{ from: location }} />;
  }
  return <Navigate to="/login" replace />;
};

export default RecoveryRouteGuard;
