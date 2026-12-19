import type { PartnershipScores } from "@/companion/lib/partnerships/assessment";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { certificationInputSchema } from "@/companion/lib/partnerships/assessment";
import { submitCertification } from "@/companion/lib/partnerships/assessment.functions";
import {
  classificationStandards,
  corePrinciples,
  ratingDimensions,
  ratingGroups,
  scoringLevels,
} from "@/companion/lib/partnerships/gcbtas";
import { PartnerMechanismAssessment } from "@/companion/components/partnerships/partner-mechanism-assessment";
import { parseStoredPartnerMechanisms, scoreMechanism } from "@/companion/lib/partnerships/mechanisms";

type Organisation = { id: string; name: string; kind: string };
type Application = {
  id: string;
  organisation_id: string;
  status: string;
  certification_level: string;
  overall_percent: number;
  eligible: boolean;
  review_notes: string;
  valid_until: string | null;
  classification_scores: unknown;
  rating_scores: unknown;
  principle_scores: unknown;
  partner_scores: unknown;
  partner_mechanisms?: unknown;
  evidence_notes: string;
};

function previousScores(value: unknown): Record<string, number> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, number>)
    : {};
}
function ScoreField({
  id,
  title,
  objective,
  values,
}: {
  id: string;
  title: string;
  objective: string;
  values: Record<string, number>;
}) {
  return (
    <label className="score-field">
      <span>
        <strong>
          {id} · {title}
        </strong>
        <small>{objective}</small>
      </span>
      <select className="field" name={id} required defaultValue={values[id] ?? ""}>
        <option value="">Score</option>
        {scoringLevels.map((level) => (
          <option key={level.score} value={level.score}>
            {level.score} — {level.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CertificationApplicationForm({
  organisation,
  applications,
  onChanged,
}: {
  organisation: Organisation;
  applications: Application[];
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const latest = applications.find((item) => item.organisation_id === organisation.id);
  const cbt = organisation.kind === "cbt";
  const classification = previousScores(latest?.classification_scores);
  const rating = previousScores(latest?.rating_scores);
  const principles = previousScores(latest?.principle_scores);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const collect = (ids: string[]) =>
      Object.fromEntries(ids.map((id) => [id, Number(fields.get(id))]));
    setBusy(true);
    try {
      const input = certificationInputSchema.parse({
        organisation_id: organisation.id,
        track: "cbt",
        classification_scores: collect(classificationStandards.map((item) => item.id)),
        rating_scores: collect(ratingDimensions.map((item) => item.id)),
        principle_scores: collect(corePrinciples.map((item) => item.code)),
        partner_scores: {},
        evidence_notes: String(fields.get("evidence_notes") || ""),
      });
      await submitCertification({ data: input });
      toast.success("Assessment submitted for independent review");
      await onChanged();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Complete every score and evidence note",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="opportunity-card certification-form-card">
      <div className="card-meta">
        <span className="pill">
          {cbt
            ? "Direct GCBTAS certification"
            : "Certification for private tourism companies (adjusted GCBTAS)"}
        </span>
        <span>{organisation.name}</span>
      </div>
      {latest && (
        <div className="assessment-summary">
          <strong>
            {latest.overall_percent}% · {latest.certification_level}
          </strong>
          <span className="pill">{latest.status}</span>
          <p>
            {latest.eligible
              ? "Meets the calculated gates; certification still requires evidence review."
              : "Does not currently meet every calculated certification gate."}
          </p>
          {latest.review_notes && (
            <p>
              <strong>Review:</strong> {latest.review_notes}
            </p>
          )}
          {latest.valid_until && <p>Valid until {latest.valid_until}</p>}
          {!cbt && parseStoredPartnerMechanisms(latest.partner_mechanisms).length > 0 && (
            <p>
              <strong>Mechanisms assessed:</strong>{" "}
              {parseStoredPartnerMechanisms(latest.partner_mechanisms)
                .map((item) => `${item.name} (${scoreMechanism(item.scores as PartnershipScores).score}%)`)
                .join(" · ")}
            </p>
          )}
        </div>
      )}
      <details
        className="certification-form-disclosure"
        open={!latest || latest.status === "rejected"}
      >
        <summary>
          {latest
            ? "Submit a new assessment"
            : cbt
              ? "Open the GCBTAS certification form"
              : "Open the certification form for private tourism companies"}
        </summary>
        {cbt ? (
          <form className="form-stack" onSubmit={submit}>
            <p className="form-intro">
              Your GCBTAS CBT certification form. Score current practice honestly from 1 to 5 in
              each of the three parts below; open each part to complete it. Self-assessment does not
              publish a certified result.
            </p>
            <details className="mechanism-fold">
              <summary>
                <strong>Part 1 · 21 Classification Standards</strong>
                <span className="pill">70% of the score</span>
              </summary>
              <div className="score-fields">
                {classificationStandards.map((item) => (
                  <ScoreField
                    key={item.id}
                    id={item.id}
                    title={item.title}
                    objective={item.objective}
                    values={classification}
                  />
                ))}
              </div>
            </details>
            <details className="mechanism-fold">
              <summary>
                <strong>Part 2 · 50 Rating Dimensions</strong>
                <span className="pill">30% of the score</span>
              </summary>
              {ratingGroups.map((group) => (
                <section className="rating-group" key={group.n}>
                  <h4>
                    Group {group.n} · {group.name}
                  </h4>
                  <div className="score-fields">
                    {ratingDimensions
                      .filter((item) => item.num >= group.from && item.num <= group.to)
                      .map((item) => (
                        <ScoreField
                          key={item.id}
                          id={item.id}
                          title={item.title}
                          objective={item.objective}
                          values={rating}
                        />
                      ))}
                  </div>
                </section>
              ))}
            </details>
            <details className="mechanism-fold">
              <summary>
                <strong>Part 3 · 25 Core CBT Principles</strong>
                <span className="pill">Critical gates</span>
              </summary>
              <p className="form-intro">
                Critical principles below 3/5 prevent certification regardless of the numerical
                average.
              </p>
              <div className="score-fields">
                {corePrinciples.map((item) => (
                  <ScoreField
                    key={item.code}
                    id={item.code}
                    title={`${item.title} (${item.priority})`}
                    objective={item.desc}
                    values={principles}
                  />
                ))}
              </div>
            </details>
            <label>
              Supporting evidence and contextual notes
              <textarea
                className="field"
                name="evidence_notes"
                required
                minLength={20}
                maxLength={6000}
                rows={6}
                defaultValue={latest?.evidence_notes ?? ""}
                placeholder="Identify governance records, community evidence, financial records, consent records, policies and other evidence supporting these scores."
              />
            </label>
            <p className="privacy-note">
              The reviewer may request additional evidence. A calculated score is not certification
              and cannot be influenced by membership payment.
            </p>
            <Button type="submit" disabled={busy}>
              {busy ? "Submitting…" : "Submit for independent review"}
            </Button>
          </form>
        ) : (
          <PartnerMechanismAssessment
            organisationId={organisation.id}
            previous={latest?.partner_mechanisms}
            previousNotes={latest?.evidence_notes ?? ""}
            onChanged={onChanged}
          />
        )}
      </details>
    </article>
  );
}
