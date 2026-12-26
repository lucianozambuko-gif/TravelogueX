import { createFileRoute, Link } from "@/companion/router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FileCheck, Handshake, ShieldAlert, Scale } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/companion/lib/partnerships/platform";
import { agreementSchema, disputeSchema } from "@/companion/lib/partnerships/ecosystem";
import {
  partnershipAssessmentSchema,
  partnershipDimensions,
  summarisePartnership,
  type PartnershipScores,
} from "@/companion/lib/partnerships/assessment";
import { savePartnershipAssessment } from "@/companion/lib/partnerships/assessment.functions";
import {
  confirmAgreement,
  createDispute,
  getMyPartnerships,
  respondToInterest,
  saveAgreement,
  terminateAgreement,
} from "@/companion/lib/partnerships/ecosystem.functions";

const options = queryOptions({ queryKey: ["my-partnerships"], queryFn: () => getMyPartnerships() });
type Contact = Awaited<ReturnType<typeof getMyPartnerships>>["contacts"][number];
type Agreement = Awaited<ReturnType<typeof getMyPartnerships>>["agreements"][number];

export const Route = createFileRoute("/partnerships/_member/agreements")({
  head: () =>
    pageHead(
      "My partnership agreements",
      "Review interest, document fair terms, confirm agreements and report partnership disputes.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  component: Agreements,
});

/** The person on the other side: their name and organisation, with a link to their TravelogueX profile. */
function OtherParty({ contact }: { contact: Contact | undefined }) {
  if (!contact) return null;
  const name = contact.organisation_name
    ? `${contact.organisation_name} (${contact.display_name})`
    : contact.display_name;
  return (
    <p>
      <strong>{name}</strong>
      {contact.member_id && (
        <>
          {" · "}
          <Link to={`/member/${contact.member_id}`} className="text-primary">
            View profile and message
          </Link>
        </>
      )}
    </p>
  );
}

function Agreements() {
  const { data } = useSuspenseQuery(options);
  const contactFor = (id: string | undefined) => data.contacts.find((row) => row.user_id === id);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["my-partnerships"] });
  }
  async function respond(
    opportunityId: string,
    counterpartId: string,
    status: "accepted" | "declined",
  ) {
    setBusy(true);
    try {
      await respondToInterest({
        data: { opportunity_id: opportunityId, counterpart_id: counterpartId, status },
      });
      toast.success(
        status === "accepted"
          ? "Interest accepted — a draft agreement is ready"
          : "Interest declined",
      );
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to respond");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">VOLUNTARY. TRANSPARENT. NONEXCLUSIVE.</div>
        <h1 className="page-title">Partnerships & agreements</h1>
        <p>
          Move from an expression of interest to documented responsibilities and financial
          arrangements. Agreements become active only after both parties confirm.
        </p>
      </div>
      <div className="notice-panel">
        <Handshake />
        <p>
          Accepting interest records a partnership response; it does not independently verify
          real-world engagement. No automatic exclusivity applies, and community ownership remains
          with the community.
        </p>
      </div>
      <section className="content-section">
        <div className="section-heading">
          <h2>Expressions of interest</h2>
          <span className="pill">{data.interests.length} records</span>
        </div>
        {data.interests.length ? (
          <div className="content-list">
            {data.interests.map((interest) => {
              const incoming = interest.opportunities?.owner_id === data.userId;
              return (
                <article
                  className="opportunity-card"
                  key={`${interest.opportunity_id}-${interest.user_id}`}
                >
                  <div className="card-meta">
                    <span className="pill">
                      {incoming ? "Incoming" : "Sent by you"} · {interest.status}
                    </span>
                    <span>{interest.opportunities?.title}</span>
                  </div>
                  <OtherParty
                    contact={contactFor(incoming ? interest.user_id : interest.opportunities?.owner_id)}
                  />
                  <p>{interest.note}</p>
                  {incoming && interest.status === "pending" && (
                    <div className="card-actions">
                      <Button
                        disabled={busy}
                        onClick={() =>
                          respond(interest.opportunity_id, interest.user_id, "accepted")
                        }
                      >
                        Accept & create draft agreement
                      </Button>
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          respond(interest.opportunity_id, interest.user_id, "declined")
                        }
                      >
                        Decline
                      </Button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <Handshake />
            <h3>No partnership interest yet</h3>
            <p>Express interest in an opportunity or wait for a member to respond to yours.</p>
          </div>
        )}
      </section>
      <section className="content-section">
        <div className="section-heading">
          <h2>Agreements</h2>
          <span className="pill">
            {data.agreements.filter((agreement) => agreement.status === "active").length} active
          </span>
        </div>
        {data.agreements.length ? (
          <div className="content-list">
            {data.agreements.map((agreement) => (
              <AgreementCard
                key={agreement.id}
                agreement={agreement}
                contact={contactFor(
                  agreement.owner_id === data.userId ? agreement.counterpart_id : agreement.owner_id,
                )}
                userId={data.userId}
                disputes={data.disputes.filter((dispute) => dispute.agreement_id === agreement.id)}
                assessments={data.assessments.filter(
                  (assessment) => assessment.agreement_id === agreement.id,
                )}
                onChanged={refresh}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <FileCheck />
            <h3>No draft agreements</h3>
            <p>Accept an expression of interest to create a fair-partnership draft.</p>
          </div>
        )}
      </section>
    </main>
  );
}

function AgreementCard({
  agreement,
  contact,
  userId,
  disputes,
  assessments,
  onChanged,
}: {
  agreement: Agreement;
  contact: Contact | undefined;
  userId: string;
  disputes: Awaited<ReturnType<typeof getMyPartnerships>>["disputes"];
  assessments: Awaited<ReturnType<typeof getMyPartnerships>>["assessments"];
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [showDispute, setShowDispute] = useState(false);
  const [showAssessment, setShowAssessment] = useState(false);
  const confirmed =
    userId === agreement.owner_id ? agreement.owner_confirmed : agreement.counterpart_confirmed;
  const ownAssessment = assessments.find((assessment) => assessment.assessor_id === userId);
  const summary = summarisePartnership(
    assessments.map((assessment) => ({
      assessor_id: assessment.assessor_id,
      scores: assessment.scores as unknown as PartnershipScores,
      reason: assessment.reason,
    })),
  );

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const input = agreementSchema.parse({
        id: agreement.id,
        responsibilities: String(fields.get("responsibilities")),
        financial_arrangements: String(fields.get("financial_arrangements")),
        starts_on: String(fields.get("starts_on") || ""),
        ends_on: String(fields.get("ends_on") || ""),
      });
      await saveAgreement({ data: input });
      toast.success("Terms saved; both parties must confirm again");
      await onChanged();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Check the agreement terms");
    } finally {
      setBusy(false);
    }
  }
  async function action(kind: "confirm" | "terminate") {
    setBusy(true);
    try {
      if (kind === "confirm") await confirmAgreement({ data: { id: agreement.id } });
      else await terminateAgreement({ data: { id: agreement.id } });
      toast.success(kind === "confirm" ? "Your confirmation is recorded" : "Agreement terminated");
      await onChanged();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to update agreement");
    } finally {
      setBusy(false);
    }
  }
  async function dispute(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const input = disputeSchema.parse({
        agreement_id: agreement.id,
        subject: String(fields.get("subject")),
        description: String(fields.get("description")),
      });
      await createDispute({ data: input });
      toast.success("Dispute submitted for administrator review");
      setShowDispute(false);
      await onChanged();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Check the dispute details");
    } finally {
      setBusy(false);
    }
  }

  async function assess(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    try {
      const scores = Object.fromEntries(
        partnershipDimensions.map((dimension) => [
          dimension.key,
          Number(fields.get(dimension.key)),
        ]),
      ) as PartnershipScores;
      const input = partnershipAssessmentSchema.parse({
        agreement_id: agreement.id,
        scores,
        reason: String(fields.get("reason")),
      });
      await savePartnershipAssessment({ data: input });
      toast.success("Partnership fairness assessment saved");
      setShowAssessment(false);
      await onChanged();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Complete all six scores and a short reason",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="opportunity-card agreement-card">
      <div className="card-meta">
        <span className="pill">{agreement.status}</span>
        <span>
          {agreement.owner_confirmed ? "Owner confirmed" : "Owner pending"} ·{" "}
          {agreement.counterpart_confirmed ? "Partner confirmed" : "Partner pending"}
        </span>
      </div>
      <h3>{agreement.title}</h3>
      <OtherParty contact={contact} />
      <div className="fairness-terms">
        <span>✓ Voluntary agreement</span>
        <span>✓ Nonexclusive by default</span>
        <span>✓ Community autonomy protected</span>
        <span>✓ Termination available</span>
      </div>
      <form className="form-stack" key={agreement.updated_at} onSubmit={save}>
        <label>
          Responsibilities and documented contributions
          <textarea
            className="field"
            name="responsibilities"
            required
            minLength={20}
            maxLength={5000}
            rows={4}
            defaultValue={agreement.responsibilities}
            disabled={agreement.status !== "draft"}
            placeholder="Record what each party will contribute and deliver…"
          />
        </label>
        <label>
          Financial arrangements, costs and commissions
          <textarea
            className="field"
            name="financial_arrangements"
            required
            minLength={10}
            maxLength={3000}
            rows={3}
            defaultValue={agreement.financial_arrangements}
            disabled={agreement.status !== "draft"}
            placeholder="State amounts, commissions, costs or that no payment applies…"
          />
        </label>
        <div className="form-grid">
          <label>
            Start date <span className="optional">Optional</span>
            <input
              className="field"
              type="date"
              name="starts_on"
              defaultValue={agreement.starts_on ?? ""}
              disabled={agreement.status !== "draft"}
            />
          </label>
          <label>
            End date <span className="optional">Optional</span>
            <input
              className="field"
              type="date"
              name="ends_on"
              defaultValue={agreement.ends_on ?? ""}
              disabled={agreement.status !== "draft"}
            />
          </label>
        </div>
        {agreement.status === "draft" && (
          <div className="card-actions">
            <Button type="submit" disabled={busy}>
              Save terms
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || confirmed || !agreement.responsibilities || !agreement.financial_arrangements}
              onClick={() => action("confirm")}
            >
              {confirmed ? "You have confirmed" : "Confirm these terms"}
            </Button>
            <span className="privacy-note">
              {agreement.responsibilities
                ? "The agreement starts once both of you have confirmed."
                : "Save the terms first. Then both of you confirm them."}
            </span>
          </div>
        )}
      </form>
      {agreement.status === "active" && (
        <section className="partnership-score">
          <div className="section-heading">
            <div>
              <div className="eyebrow">GCBTAS-ALIGNED PARTNERSHIP CHECK</div>
              <h3>Fairness & CBT-goal fit</h3>
            </div>
            <Scale className="text-primary" />
          </div>
          {summary ? (
            <>
              <div className="score-result">
                <strong>{summary.score}/100</strong>
                <span className="pill">
                  {summary.complete ? "Both parties" : "One party"} · {summary.label}
                </span>
              </div>
              <p>{summary.reason}</p>
              <div className="score-dimensions">
                {summary.dimensions.map((dimension) => (
                  <div key={dimension.key}>
                    <span>{dimension.title}</span>
                    <strong>{dimension.value.toFixed(1)}/5</strong>
                  </div>
                ))}
              </div>
              {assessments.map((assessment) => (
                <p className="assessment-reason" key={assessment.assessor_id}>
                  <strong>
                    {assessment.assessor_id === userId
                      ? "Your reason:"
                      : "Other participant’s reason:"}
                  </strong>{" "}
                  {assessment.reason}
                </p>
              ))}
            </>
          ) : (
            <p>
              No assessment yet. Each participant scores six dimensions from 1–5; the combined score
              and short reason appear here.
            </p>
          )}
          <p className="privacy-note">
            Participant self-assessment, not independent certification. Community authority below
            3/5 is flagged regardless of the total.
          </p>
          <div className="card-actions">
            <Button variant="outline" onClick={() => setShowAssessment(!showAssessment)}>
              {ownAssessment ? "Update my assessment" : "Assess this partnership"}
            </Button>
            <Button variant="outline" onClick={() => {
                if (window.confirm("End this agreement? This cannot be undone.")) void action("terminate");
              }}
            >
              Terminate agreement
            </Button>
            <Button variant="ghost" onClick={() => setShowDispute(!showDispute)}>
              <ShieldAlert />
              Report a dispute
            </Button>
          </div>
          {showAssessment && (
            <form className="form-stack comment-form" onSubmit={assess}>
              <div className="score-fields">
                {partnershipDimensions.map((dimension) => (
                  <label className="score-field" key={dimension.key}>
                    <span>
                      <strong>{dimension.title}</strong>
                      <small>
                        {dimension.principles} — {dimension.description}
                      </small>
                    </span>
                    <select
                      className="field"
                      name={dimension.key}
                      required
                      defaultValue={
                        ownAssessment
                          ? (ownAssessment.scores as unknown as PartnershipScores)[dimension.key]
                          : ""
                      }
                    >
                      <option value="">Score</option>
                      <option value="1">1 — Not present</option>
                      <option value="2">2 — Weak</option>
                      <option value="3">3 — Moderate</option>
                      <option value="4">4 — Strong</option>
                      <option value="5">5 — Excellent</option>
                    </select>
                  </label>
                ))}
              </div>
              <label>
                Short reason for your scores
                <textarea
                  className="field"
                  name="reason"
                  required
                  minLength={10}
                  maxLength={500}
                  rows={3}
                  defaultValue={ownAssessment?.reason ?? ""}
                  placeholder="Identify the strongest area and the most important improvement."
                />
              </label>
              <Button type="submit" disabled={busy}>
                Save fairness score
              </Button>
            </form>
          )}
        </section>
      )}
      {disputes.map((item) => (
        <div className="status-line" key={item.id}>
          <strong>{item.subject}</strong>
          <span className="pill">{item.status}</span>
          {item.admin_notes && <p>{item.admin_notes}</p>}
        </div>
      ))}
      {showDispute && (
        <form className="form-stack comment-form" onSubmit={dispute}>
          <label>
            Subject
            <input className="field" name="subject" required minLength={5} maxLength={160} />
          </label>
          <label>
            What happened?
            <textarea
              className="field"
              name="description"
              required
              minLength={20}
              maxLength={4000}
              rows={4}
            />
          </label>
          <Button type="submit" disabled={busy}>
            Submit dispute
          </Button>
        </form>
      )}
    </article>
  );
}
