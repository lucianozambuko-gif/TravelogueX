import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { RegistrationFields } from "@/components/partnerships/registration-fields";
import { supabase } from "@/integrations/supabase/client";
import {
  isMembershipType,
  pageHead,
  registrationDetailsFromForm,
  type MembershipType,
} from "@/lib/partnerships/platform";
import {
  saveIndividualProfile,
  saveOrganisationProfile,
} from "@/lib/partnerships/platform.functions";
import { ConsentFields } from "@/components/partnerships/privacy-centre";
import { PRIVACY_VERSION, consentFromForm } from "@/lib/partnerships/privacy";

export const Route = createFileRoute("/partnerships/auth")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { mode?: string | undefined; type?: string | undefined } => ({
    mode: typeof s["mode"] === "string" ? s["mode"] : undefined,
    type: typeof s["type"] === "string" ? s["type"] : undefined,
  }),
  head: () =>
    pageHead(
      "Join or sign in",
      "Complete a tailored TravelogueX Partnerships registration as a CBT enterprise, tourism company or individual member.",
    ),
  component: Auth,
});

const registrationLabels = {
  cbt: "CBT enterprise registration",
  company: "Tourism company registration",
  individual: "Individual member registration",
};

function Auth() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [register, setRegister] = useState(search.mode === "register");
  const [type, setType] = useState<MembershipType>(
    search.type && isMembershipType(search.type) ? search.type : "individual",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [forgot, setForgot] = useState(false);

  useEffect(() => {
    setRegister(search.mode === "register");
    if (search.type && isMembershipType(search.type)) setType(search.type);
  }, [search.mode, search.type]);
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) navigate({ to: "/partnerships/dashboard" });
    });
  }, [navigate]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (!z.string().email().safeParse(email).success)
        throw new Error("Enter a valid account email address.");
      if (forgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/partnerships/reset-password",
        });
        if (error) throw error;
        setNotice("Check your email for a password reset link.");
      } else if (register) {
        if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
        const fields = new FormData(event.currentTarget);
        const details = registrationDetailsFromForm(type, fields);
        const consent = consentFromForm(fields);
        const displayName =
          details.kind === "individual" ? details.display_name : details.contact_name;
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/partnerships/auth",
            data: {
              display_name: displayName,
              requested_membership: type,
              registration_details: details,
              popia_consent: { ...consent, version: PRIVACY_VERSION },
            },
          },
        });
        if (error) throw error;
        if (data.session) {
          const membership = await supabase.rpc("choose_membership", { member_type: type });
          if (membership.error) throw membership.error;
          if (details.kind === "individual") await saveIndividualProfile({ data: details });
          else await saveOrganisationProfile({ data: details });
          const cleared = await supabase.auth.updateUser({ data: { registration_details: null } });
          if (cleared.error) throw cleared.error;
          await navigate({ to: "/partnerships/dashboard" });
        } else {
          setNotice(
            "Check your email to confirm your account. Your registration details will be completed when you sign in.",
          );
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const requested = data.user?.user_metadata["requested_membership"];
        if (typeof requested === "string" && isMembershipType(requested)) {
          const membership = await supabase.rpc("choose_membership", { member_type: requested });
          if (membership.error) throw membership.error;
        }
        await navigate({ to: "/partnerships/dashboard" });
      }
    } catch (cause) {
      if (cause instanceof z.ZodError)
        setError(cause.issues[0]?.message ?? "Check the required registration details.");
      else
        setError(cause instanceof Error ? cause.message : "Unable to continue. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <section className={register && !forgot ? "form-panel registration-panel" : "form-panel"}>
        <div className="eyebrow">WELCOME TO COMMONGROUND</div>
        <h1>
          {forgot ? "Reset your password" : register ? "Find your common ground." : "Welcome back."}
        </h1>
        <p>
          {forgot
            ? "We’ll send you a secure link to choose a new password."
            : register
              ? "Choose your membership and complete its tailored registration. Fields marked * are required."
              : "Sign in to your community tourism network."}
        </p>
        {!register && !forgot && (
          <p className="text-sm">
            Already advertise with TravelogueX? Use the same account here; there is no separate
            sign-up.
          </p>
        )}
        {register && !forgot && (
          <>
            <div className="role-picker" aria-label="Membership type">
              {(["cbt", "company", "individual"] as const).map((value) => (
                <Button
                  type="button"
                  key={value}
                  variant={type === value ? "default" : "outline"}
                  onClick={() => {
                    setType(value);
                    setError("");
                  }}
                >
                  {value === "cbt"
                    ? "CBT enterprise"
                    : value === "company"
                      ? "Tourism company"
                      : "Individual"}
                </Button>
              ))}
            </div>
            <h2 className="registration-title">{registrationLabels[type]}</h2>
            {type !== "individual" && (
              <p className="privacy-note">
                GCBTAS alignment details are self-declared at registration. Certification requires a
                separate assessment and independent evidence review.
              </p>
            )}
          </>
        )}
        <form onSubmit={submit} className="form-stack">
          <fieldset className="registration-section account-section">
            <legend>Account access</legend>
            <div className={register && !forgot ? "form-grid" : "form-stack"}>
              <label>
                Account email address <span aria-hidden="true">*</span>
                <input
                  className="field"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  maxLength={255}
                />
              </label>
              {!forgot && (
                <label>
                  Password <span aria-hidden="true">*</span>
                  <input
                    className="field"
                    type="password"
                    required
                    minLength={register ? 8 : undefined}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={register ? "new-password" : "current-password"}
                  />
                </label>
              )}
            </div>
          </fieldset>
          {register && !forgot && (
            <RegistrationFields key={type} type={type} values={{ contact_email: email }} />
          )}
          {register && !forgot && <ConsentFields />}
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="form-notice" role="status">
              {notice}
            </div>
          )}
          <Button type="submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : forgot
                ? "Send reset link"
                : register
                  ? "Create account and register"
                  : "Sign in"}
          </Button>
        </form>
        <div className="form-switch">
          <Button
            variant="link"
            onClick={() => {
              setForgot(false);
              setRegister(!register);
              setNotice("");
              setError("");
            }}
          >
            {register ? "Already a member? Sign in" : "New to the network? Join for free"}
          </Button>
          {!register && !forgot && (
            <Button variant="link" onClick={() => setForgot(true)}>
              Forgot password?
            </Button>
          )}
          {forgot && (
            <Button variant="link" onClick={() => setForgot(false)}>
              Back to sign in
            </Button>
          )}
        </div>
        <p className="mt-4">
          By joining, you agree to the{" "}
          <Link to="/partnerships/terms" className="text-primary">
            terms
          </Link>
          , respectful participation, transparent partnerships and community autonomy.{" "}
          <Link to="/partnerships/about" className="text-primary">
            About our principles
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
