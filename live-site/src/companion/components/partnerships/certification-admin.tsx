import type { PartnershipScores } from "@/companion/lib/partnerships/assessment";
import { useState } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getCertificationReviewQueue,
  reviewCertification,
} from "@/companion/lib/partnerships/assessment.functions";
import { parseStoredPartnerMechanisms, scoreMechanism } from "@/companion/lib/partnerships/mechanisms";

const options = queryOptions({
  queryKey: ["certification-review"],
  queryFn: () => getCertificationReviewQueue(),
});
export function CertificationAdmin() {
  const { data } = useSuspenseQuery(options);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    try {
      await reviewCertification({
        data: {
          id: String(fields.get("id")),
          status: fields.get("status") as "certified" | "rejected",
          notes: String(fields.get("notes")),
          validity_years: Number(fields.get("validity_years")),
        },
      });
      toast.success("Certification review saved");
      await queryClient.invalidateQueries({ queryKey: ["certification-review"] });
      await queryClient.invalidateQueries({ queryKey: ["public-directory"] });
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to save review");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Certification review</h2>
      <p className="section-subtitle form-intro">
        Verify the underlying evidence and contextual judgement. Calculated eligibility is necessary
        but does not require approval.
      </p>
      <div className="content-list">
        {data.map((application) => (
          <form className="opportunity-card form-stack" key={application.id} onSubmit={submit}>
            <input type="hidden" name="id" value={application.id} />
            <div className="card-meta">
              <span className="pill">
                {application.track === "cbt"
                  ? "Direct GCBTAS certification (CBT)"
                  : "Certification for private tourism companies (adjusted GCBTAS)"}{" "}
                · {application.status}
              </span>
              <span>
                {application.organisations?.name} · {application.organisations?.country}
              </span>
            </div>
            <div className="assessment-summary">
              <strong>
                {application.overall_percent}% · {application.certification_level}
              </strong>
              <span>
                {application.eligible ? "Calculated gates passed" : "Calculated gates not passed"}
              </span>
              {application.track === "cbt" && (
                <p>
                  Classification {application.classification_percent}% (70%) · Rating{" "}
                  {application.rating_percent}% (30%)
                </p>
              )}
              {application.track === "partner" &&
                parseStoredPartnerMechanisms(application.partner_mechanisms).map((item) => (
                  <p key={item.name}>
                    <strong>{item.name}</strong> · {scoreMechanism(item.scores as PartnershipScores).score}% ·{" "}
                    {item.custom ? "member-defined" : "listed"}
                    {item.scores.authority < 3 ? " · community authority below 3/5" : ""}
                    {item.custom
                      ? ` — ${item.explanation} (GCBTAS ${item.principles.join(", ")})`
                      : ""}
                  </p>
                ))}
              <p>{application.evidence_notes}</p>
            </div>
            {application.status === "submitted" ? (
              <>
                <label>
                  Decision
                  <select className="field" name="status">
                    <option value="certified" disabled={!application.eligible}>
                      Certify
                    </option>
                    <option value="rejected">Reject / request improvement</option>
                  </select>
                </label>
                <label>
                  Validity in years
                  <select className="field" name="validity_years" defaultValue="1">
                    <option value="1">1 year</option>
                    <option value="2">2 years</option>
                    <option value="3">3 years</option>
                  </select>
                </label>
                <label>
                  Evidence-based review notes
                  <textarea
                    className="field"
                    name="notes"
                    required
                    minLength={10}
                    maxLength={4000}
                    rows={4}
                  />
                </label>
                <Button type="submit" disabled={busy}>
                  Save independent decision
                </Button>
              </>
            ) : (
              <p className="privacy-note">
                {application.review_notes}{" "}
                {application.valid_until ? `· Valid until ${application.valid_until}` : ""}
              </p>
            )}
          </form>
        ))}
      </div>
      {!data.length && (
        <div className="empty-state">
          <BadgeCheck />
          <h3>No certification applications</h3>
          <p>Submitted CBT and private-company assessments will appear here.</p>
        </div>
      )}
    </section>
  );
}
