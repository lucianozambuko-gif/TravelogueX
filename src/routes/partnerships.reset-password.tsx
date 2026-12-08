import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/partnerships/platform";
export const Route = createFileRoute("/partnerships/reset-password")({
  head: () =>
    pageHead(
      "Reset password",
      "Securely choose a new password for your TravelogueX Partnerships account.",
    ),
  component: Reset,
});
function Reset() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    let active = true;
    // The auth client consumes the recovery hash when restoring the session.
    // Validate the restored user rather than relying on a hash that may be gone.
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (active) {
          setReady(!!user);
          setChecking(false);
        }
      })
      .catch(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!ready || busy) return;
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords must match.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to update your password. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="container">
      <section className="form-panel">
        <h1>Choose a new password</h1>
        {checking ? (
          <p role="status">Checking your reset link…</p>
        ) : done ? (
          <>
            <p>Your password has been updated.</p>
            <Button asChild>
              <Link to="/partnerships/dashboard">Go to dashboard</Link>
            </Button>
          </>
        ) : ready ? (
          <form className="form-stack" onSubmit={submit}>
            <label>
              New password
              <input
                className="field"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label>
              Confirm password
              <input
                className="field"
                type="password"
                autoComplete="new-password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Updating…" : "Update password"}
            </Button>
          </form>
        ) : (
          <>
            <p>
              Open the password reset link from your email. If it has expired, request another link.
            </p>
            <Button asChild>
              <Link to="/partnerships/auth">Back to sign in</Link>
            </Button>
          </>
        )}
      </section>
    </main>
  );
}
