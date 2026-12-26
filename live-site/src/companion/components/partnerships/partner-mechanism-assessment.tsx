import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { partnershipDimensions } from "@/companion/lib/partnerships/assessment";
import { submitPartnerMechanismCertification } from "@/companion/lib/partnerships/assessment.functions";
import {
  calculatePartnerMechanismAssessment,
  establishedMechanisms,
  maxOtherMechanisms,
  parseStoredPartnerMechanisms,
  partnerCertificationSchema,
} from "@/companion/lib/partnerships/mechanisms";
import {
  CustomMechanismEditor,
  DimensionScoreFields,
  MechanismPanel,
  ScorePill,
  UniversalRequirements,
  draftScores,
  emptyDraft,
  type MechanismDraft,
} from "@/companion/components/partnerships/mechanisms";

const toText = (scores: Record<string, number>) =>
  Object.fromEntries(Object.entries(scores).map(([key, value]) => [key, String(value)]));
const complete = (scores: Record<string, string>) =>
  partnershipDimensions.every((d) => Number(scores[d.key]) >= 1);

/** Private-company CBT Partner recognition: the company scores its own practice in each partnership mechanism it uses. */
export function PartnerMechanismAssessment({
  organisationId,
  previous,
  previousNotes,
  onChanged,
}: {
  organisationId: string;
  previous: unknown;
  previousNotes: string;
  onChanged: () => Promise<void>;
}) {
  const stored = useMemo(() => parseStoredPartnerMechanisms(previous), [previous]);
  const [listed, setListed] = useState<Record<string, Record<string, string>>>(() =>
    Object.fromEntries(
      stored.filter((item) => !item.custom).map((item) => [item.name, toText(item.scores)]),
    ),
  );
  const storedOwn = stored.flatMap((item) =>
    item.custom
      ? [
          {
            name: item.name,
            explanation: item.explanation,
            principles: item.principles,
            scores: toText(item.scores),
          },
        ]
      : [],
  );
  const [useOther, setUseOther] = useState(storedOwn.length > 0);
  const [drafts, setDrafts] = useState<MechanismDraft[]>(
    storedOwn.length ? storedOwn : [emptyDraft()],
  );
  const [notes, setNotes] = useState(previousNotes);
  const [busy, setBusy] = useState(false);

  const mechanisms = [
    ...Object.entries(listed).map(([name, scores]) => ({
      custom: false as const,
      name,
      scores: draftScores({ scores }),
    })),
    ...(useOther
      ? drafts.map((draft) => ({
          custom: true as const,
          name: draft.name.trim(),
          explanation: draft.explanation.trim(),
          principles: draft.principles,
          scores: draftScores(draft),
        }))
      : []),
  ];
  const scored = [
    ...Object.entries(listed)
      .filter(([, scores]) => complete(scores))
      .map(([name, scores]) => ({ name, scores: draftScores({ scores }) })),
    ...(useOther
      ? drafts
          .filter((draft) => draft.name.trim() && complete(draft.scores))
          .map((draft) => ({ name: draft.name.trim(), scores: draftScores(draft) }))
      : []),
  ];
  const preview = calculatePartnerMechanismAssessment(scored);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = partnerCertificationSchema.safeParse({
      organisation_id: organisationId,
      mechanisms,
      evidence_notes: notes,
    });
    if (!parsed.success) {
      toast.error(
        parsed.error.issues[0]?.message ?? "Complete every mechanism score and the evidence note",
      );
      return;
    }
    setBusy(true);
    try {
      await submitPartnerMechanismCertification({ data: parsed.data });
      toast.success("Assessment submitted for independent review");
      await onChanged();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to submit the assessment");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <p className="form-intro">
        Your certification for private tourism companies (adjusted GCBTAS) is assessed through the
        partnership mechanisms your company actually practises with CBT enterprises. Select each
        one, read its GCBTAS reference, then score your own practice on the six GCBTAS dimensions.
      </p>
      <UniversalRequirements />
      <fieldset className="choice-fieldset">
        <legend>
          Partnership mechanisms your company practises <span aria-hidden="true">*</span>
        </legend>
        <div className="choice-grid">
          {establishedMechanisms.map((item) => (
            <label className="choice-option" key={item.name}>
              <input
                type="checkbox"
                checked={item.name in listed}
                onChange={(event) => {
                  const next = { ...listed };
                  if (event.target.checked) next[item.name] = {};
                  else delete next[item.name];
                  setListed(next);
                }}
              />
              <span>{item.name}</span>
            </label>
          ))}
          <label className="choice-option">
            <input
              type="checkbox"
              checked={useOther}
              onChange={(event) => setUseOther(event.target.checked)}
            />
            <span>Other — your own (up to {maxOtherMechanisms})</span>
          </label>
        </div>
      </fieldset>
      {Object.entries(listed).map(([name, scores]) => (
        <details className="mechanism-fold partner-mechanism" key={name} open>
          <summary>
            <strong>{name}</strong>
            {complete(scores) && <ScorePill scores={draftScores({ scores })} selfAssessed />}
          </summary>
          <MechanismPanel value={name} />
          <p className="form-intro">
            <strong>Your company's practice in this mechanism</strong>
          </p>
          <DimensionScoreFields
            prefix={name}
            scores={scores}
            onChange={(next) => setListed({ ...listed, [name]: next })}
          />
        </details>
      ))}
      {useOther && (
        <CustomMechanismEditor
          drafts={drafts}
          onChange={setDrafts}
          intro="Name and explain each mechanism your company uses, link it to GCBTAS principles, then score your practice from 1–5 on each GCBTAS dimension."
        />
      )}
      <div className="assessment-summary" aria-live="polite">
        <strong>
          {scored.length
            ? `${preview.overallPercent}% · ${preview.level}`
            : "Select and score at least one mechanism"}
        </strong>
        {scored.length > 0 && (
          <p>
            Average across {scored.length} scored mechanism{scored.length === 1 ? "" : "s"}.
            Certification requires at least 50% and community authority of 3/5 or more in every
            mechanism.
          </p>
        )}
        {preview.authorityGaps.length > 0 && (
          <p>
            <strong>Community authority below 3/5:</strong> {preview.authorityGaps.join(", ")}
          </p>
        )}
      </div>
      <label>
        Supporting evidence and contextual notes
        <textarea
          className="field"
          required
          minLength={20}
          maxLength={6000}
          rows={5}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Name the CBT partners, agreements, payment records, consent records and policies that show how each mechanism works in practice."
        />
      </label>
      <p className="privacy-note">
        The reviewer may request additional evidence. A calculated score is not certification and
        cannot be influenced by membership payment. Private companies are never certified as
        community-owned CBT.
      </p>
      <Button type="submit" disabled={busy}>
        {busy ? "Submitting…" : "Submit for independent review"}
      </Button>
    </form>
  );
}
