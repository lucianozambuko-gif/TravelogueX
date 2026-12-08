import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { clearSessionAndSignOut } from "@/lib/partnerships/auth-session";
import {
  PRIVACY_RESPONSE_DAYS,
  consentFromForm,
  privacyRequestKinds,
  privacyRequestOverdue,
  privacyRequestSchema,
} from "@/lib/partnerships/privacy";
import {
  acceptPrivacyNotice,
  deleteMyAccount,
  exportMyData,
  getMyPrivacy,
  getPrivacyRequests,
  submitPrivacyRequest,
  updatePrivacyRequest,
} from "@/lib/partnerships/privacy.functions";

const kindLabel = (kind: string) =>
  privacyRequestKinds.find((item) => item.value === kind)?.label.split(" — ")[0] ?? kind;
const errorText = (cause: unknown) =>
  cause instanceof Error ? cause.message : "Something went wrong. Please try again.";

/** Shared consent checkboxes used at registration and when a member confirms an updated notice. */
export function ConsentFields({ showMarketing = true }: { showMarketing?: boolean }) {
  return (
    <fieldset className="registration-section consent-section">
      <legend>Privacy and consent</legend>
      <label className="consent-row">
        <input type="checkbox" name="consent_adult" required />I confirm I am 18 years or older.{" "}
        <span aria-hidden="true">*</span>
      </label>
      <label className="consent-row">
        <input type="checkbox" name="consent_privacy" required />
        <span>
          I have read the{" "}
          <Link to="/partnerships/privacy" target="_blank" className="text-primary">
            privacy notice
          </Link>{" "}
          and agree that TravelogueX Partnerships may process my information for the purposes it
          describes, including storage outside South Africa. <span aria-hidden="true">*</span>
        </span>
      </label>
      {showMarketing && (
        <label className="consent-row">
          <input type="checkbox" name="consent_marketing" />
          Optional: send me the TravelogueX Partnerships newsletter. I can stop it at any time.
        </label>
      )}
      <p className="privacy-note">
        You can withdraw consent, download your information or delete your account at any time from
        your dashboard.
      </p>
    </fieldset>
  );
}

export function ConsentGate({ onAccepted }: { onAccepted: () => Promise<void> | void }) {
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  return (
    <section className="notice-panel consent-gate">
      <ShieldCheck />
      <form
        className="form-stack"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          try {
            await acceptPrivacyNotice({ data: consentFromForm(new FormData(event.currentTarget)) });
            toast.success("Thank you — your consent is recorded");
            await qc.invalidateQueries({ queryKey: ["my-privacy"] });
            await onAccepted();
          } catch (cause) {
            toast.error(errorText(cause));
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2>Please review our privacy notice</h2>
        <p>
          Before you continue, confirm how we may use your information under South Africa's
          Protection of Personal Information Act (POPIA).
        </p>
        <ConsentFields />
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Confirm and continue"}
        </Button>
      </form>
    </section>
  );
}

export function MyPrivacyPanel() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isPending, error } = useQuery({
    queryKey: ["my-privacy"],
    queryFn: () => getMyPrivacy(),
  });
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState("");

  async function download() {
    setBusy(true);
    try {
      const record = await exportMyData();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `commonground-my-information-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Your information has been downloaded");
    } catch (cause) {
      toast.error(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="eyebrow">
        <Lock />
        PRIVACY & MY INFORMATION
      </div>
      <h2>Your privacy rights</h2>
      <p className="section-subtitle form-intro">
        Under POPIA you may access, correct or delete your information, object to its use and
        withdraw consent. Read the{" "}
        <Link to="/partnerships/privacy" className="text-primary">
          privacy notice
        </Link>
        .
      </p>
      {isPending && <p>Loading…</p>}
      {error && <p role="alert">Unable to load your privacy settings.</p>}
      {data && (
        <div className="form-stack">
          <div className="opportunity-card">
            <h3>Consent record</h3>
            <p>
              Privacy notice accepted:{" "}
              {data.consent.privacy_accepted_at
                ? `${new Date(data.consent.privacy_accepted_at).toLocaleDateString()} (version ${data.consent.privacy_version})`
                : "not yet"}
            </p>
            <p>
              Newsletter consent:{" "}
              {data.consent.marketing_consent_at
                ? `given ${new Date(data.consent.marketing_consent_at).toLocaleDateString()}`
                : "not given"}{" "}
              ·{" "}
              <Link to="/partnerships/passport" className="text-primary">
                change newsletter settings
              </Link>
            </p>
            <p>Correct your details any time in “Registration & directory”.</p>
          </div>
          <details className="mechanism-fold">
            <summary>
              <strong>
                <Download size={16} /> Download my information
              </strong>
            </summary>
            <p>Get a copy of everything linked to your account as a file you can keep.</p>
            <Button variant="outline" disabled={busy} onClick={download}>
              Download my information
            </Button>
          </details>
          <details className="mechanism-fold">
            <summary>
              <strong>Send a privacy request</strong>
            </summary>
            <form
              className="form-stack"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const fields = new FormData(form);
                setBusy(true);
                try {
                  await submitPrivacyRequest({
                    data: privacyRequestSchema.parse({
                      kind: fields.get("kind"),
                      details: fields.get("details"),
                    }),
                  });
                  form.reset();
                  toast.success(`Request sent. We respond within ${PRIVACY_RESPONSE_DAYS} days.`);
                  await qc.invalidateQueries({ queryKey: ["my-privacy"] });
                } catch (cause) {
                  toast.error(errorText(cause));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                Request type
                <select className="field" name="kind" defaultValue="access">
                  {privacyRequestKinds.map((kind) => (
                    <option key={kind.value} value={kind.value}>
                      {kind.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Details
                <textarea
                  className="field"
                  name="details"
                  rows={3}
                  minLength={10}
                  maxLength={3000}
                  required
                />
              </label>
              <Button type="submit" disabled={busy}>
                Send request
              </Button>
            </form>
            {data.requests.length > 0 && (
              <div className="content-list mt-4">
                {data.requests.map((request) => (
                  <article className="opportunity-card" key={request.id}>
                    <div className="card-meta">
                      <span className="pill">
                        {kindLabel(request.kind)} · {request.status.replace("_", " ")}
                      </span>
                      <span>{new Date(request.created_at).toLocaleDateString()}</span>
                    </div>
                    <p className="whitespace-pre-wrap break-words">{request.details}</p>
                    {request.response && (
                      <p>
                        <strong>Response:</strong> {request.response}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </details>
          <details className="mechanism-fold">
            <summary>
              <strong>
                <Trash2 size={16} /> Delete my account
              </strong>
            </summary>
            <p>
              This permanently erases your profile, organisation listings, opportunities, saves,
              posts, events, applications, enquiries and requests. Agreements you joined as the
              second party are ended. This cannot be undone.
            </p>
            <label>
              Type DELETE to confirm
              <input
                className="field"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="off"
              />
            </label>
            <Button
              variant="destructive"
              className="mt-3"
              disabled={busy || confirm !== "DELETE"}
              onClick={async () => {
                setBusy(true);
                try {
                  await deleteMyAccount({ data: { confirm: "DELETE" } });
                  toast.success("Your account and information have been deleted");
                  await clearSessionAndSignOut(
                    qc,
                    () => supabase.auth.signOut(),
                    () => navigate({ to: "/partnerships", replace: true }),
                  );
                } catch (cause) {
                  toast.error(errorText(cause));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Permanently delete my account
            </Button>
          </details>
        </div>
      )}
    </>
  );
}

export function PrivacyRequestInbox() {
  const qc = useQueryClient();
  const {
    data = [],
    isPending,
    error,
  } = useQuery({ queryKey: ["privacy-requests"], queryFn: () => getPrivacyRequests() });
  const [busy, setBusy] = useState(false);
  return (
    <section>
      <h2>Privacy requests</h2>
      <p className="section-subtitle form-intro">
        POPIA requests from members. Verify the member, act on the request and respond within{" "}
        {PRIVACY_RESPONSE_DAYS} days.
      </p>
      {isPending && <p>Loading requests…</p>}
      {error && <p role="alert">Unable to load privacy requests.</p>}
      <div className="content-list">
        {data.map((request) => (
          <form
            className="opportunity-card form-stack"
            key={request.id}
            onSubmit={async (event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              setBusy(true);
              try {
                await updatePrivacyRequest({
                  data: {
                    id: request.id,
                    status: fields.get("status") as
                      "new" | "in_progress" | "completed" | "declined",
                    response: String(fields.get("response")),
                  },
                });
                toast.success("Privacy request updated");
                await qc.invalidateQueries({ queryKey: ["privacy-requests"] });
              } catch (cause) {
                toast.error(errorText(cause));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="card-meta">
              <span className="pill">
                {kindLabel(request.kind)} · {request.status.replace("_", " ")}
                {privacyRequestOverdue(request.created_at, request.status) ? " · overdue" : ""}
              </span>
              <span>{new Date(request.created_at).toLocaleDateString()}</span>
            </div>
            <h3>{request.profiles?.display_name || "Member"}</h3>
            <p className="whitespace-pre-wrap break-words">{request.details}</p>
            <label>
              Status
              <select className="field" name="status" defaultValue={request.status}>
                <option value="new">New</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
                <option value="declined">Declined (with reason)</option>
              </select>
            </label>
            <label>
              Response to the member
              <textarea
                className="field"
                name="response"
                rows={3}
                maxLength={3000}
                defaultValue={request.response}
              />
            </label>
            <Button type="submit" disabled={busy}>
              Save response
            </Button>
          </form>
        ))}
      </div>
      {!isPending && !error && !data.length && <p>No privacy requests yet.</p>}
    </section>
  );
}
