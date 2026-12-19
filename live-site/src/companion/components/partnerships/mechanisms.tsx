import { useState } from "react";
import { Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { partnershipDimensions, type PartnershipScores } from "@/companion/lib/partnerships/assessment";
import {
  establishedMechanisms,
  findMechanism,
  gcbtasPrincipleOptions,
  gcbtasTitle,
  maxOtherMechanisms,
  universalMechanismRequirements,
  scoreMechanism,
  type CustomMechanism,
} from "@/companion/lib/partnerships/mechanisms";
import { splitChoice } from "@/companion/lib/partnerships/platform";

export const OTHER_MECHANISM = "Other";

function ScorePill({
  scores,
  selfAssessed,
}: {
  scores: PartnershipScores;
  selfAssessed?: boolean;
}) {
  const result = scoreMechanism(scores);
  return (
    <span
      className="pill mechanism-score"
      title={partnershipDimensions.map((d) => `${d.title}: ${scores[d.key]}/5`).join("\n")}
    >
      GCBTAS {result.score}/100 · {result.label}
      {selfAssessed ? " · self-assessed" : ""}
    </span>
  );
}

function GcbtasLinks({ codes }: { codes: string[] }) {
  if (!codes.length) return null;
  return (
    <p className="gcbtas-links">
      <strong>GCBTAS alignment:</strong>{" "}
      {codes.map((code) => (
        <span className="pill" key={code} title={gcbtasTitle(code)}>
          {code} · {gcbtasTitle(code)}
        </span>
      ))}
    </p>
  );
}

function UniversalRequirements() {
  return (
    <details className="mechanism-fold mechanism-conditions">
      <summary>
        <Scale className="h-4 w-4" /> GCBTAS conditions every mechanism must meet
      </summary>
      <ul className="list-disc pl-5">
        {universalMechanismRequirements.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </details>
  );
}

/** Full detail of one listed mechanism: explanation, GCBTAS links, safeguard and dimension scores. */
function MechanismDetail({ item }: { item: (typeof establishedMechanisms)[number] }) {
  return (
    <div className="mechanism-detail">
      <p>{item.explanation}</p>
      <GcbtasLinks codes={item.gcbtas} />
      <p className="privacy-note">
        <strong>GCBTAS safeguard:</strong> {item.safeguard}
      </p>
      <DimensionList scores={item.scores} />
    </div>
  );
}

function DimensionList({ scores }: { scores: PartnershipScores }) {
  return (
    <div className="score-dimensions">
      {partnershipDimensions.map((d) => (
        <div key={d.key}>
          <span>{d.title}</span>
          <strong>{scores[d.key]}/5</strong>
        </div>
      ))}
    </div>
  );
}

/** Compact mechanism explorer: pick one from the list and its full explanation and GCBTAS evaluation appear. */
export function MechanismGuide() {
  const [value, setValue] = useState(establishedMechanisms[0]!.name);
  return (
    <div className="mechanism-guide">
      <label>
        Choose a partnership mechanism to see its explanation and GCBTAS evaluation
        <select className="field" value={value} onChange={(event) => setValue(event.target.value)}>
          {establishedMechanisms.map((item, index) => (
            <option key={item.name} value={item.name}>
              {String(index + 1).padStart(2, "0")} · {item.name} — GCBTAS{" "}
              {scoreMechanism(item.scores).score}/100
            </option>
          ))}
          <option value={OTHER_MECHANISM}>
            + Other — member-defined (up to {maxOtherMechanisms})
          </option>
        </select>
      </label>
      <MechanismPanel value={value} />
      <UniversalRequirements />
      <p className="privacy-note">
        Indicative scores rate how well each mechanism type usually fits GCBTAS partnership
        principles. They are not a score for any specific partnership; active agreements are scored
        by their participants.
      </p>
    </div>
  );
}

function MechanismPanel({ value }: { value: string }) {
  const selected = findMechanism(value);
  return (
    <div className="mechanism-explainer" aria-live="polite">
      {selected ? (
        <>
          <div className="mechanism-head">
            <strong>{selected.name}</strong>
            <ScorePill scores={selected.scores} />
          </div>
          <MechanismDetail item={selected} />
        </>
      ) : (
        <>
          <div className="mechanism-head">
            <strong>Other — member-defined</strong>
            <span className="pill">Up to {maxOtherMechanisms}</span>
          </div>
          <p>
            Publishers can add up to {maxOtherMechanisms} mechanisms of their own. Each needs the
            publisher's own explanation, links to the GCBTAS principles it supports, and a
            self-assessment against the same six GCBTAS dimensions, scored the same way.
          </p>
        </>
      )}
    </div>
  );
}

/** Shows the mechanisms of one opportunity with explanations and GCBTAS scores. */
export function MechanismSummary({
  mechanism,
  custom,
}: {
  mechanism: string;
  custom: CustomMechanism[];
}) {
  const names = splitChoice(mechanism);
  return (
    <div className="mechanism-summary">
      {names.map((name) => {
        const listed = findMechanism(name);
        const own = custom.find((item) => item.name === name);
        const explanation = listed?.explanation ?? own?.explanation ?? "";
        // Cast keeps the main app's non-strict type check happy (zod infers optional fields there).
        const scores = (listed?.scores ?? own?.scores) as PartnershipScores | undefined;
        return (
          <details className="mechanism-fold" key={name}>
            <summary>
              <strong>{name}</strong>
              {scores && <ScorePill scores={scores} selfAssessed={!listed} />}
            </summary>
            <div className="mechanism-detail">
              {explanation && <p>{explanation}</p>}
              <GcbtasLinks codes={listed?.gcbtas ?? own?.principles ?? []} />
              {listed && (
                <p className="privacy-note">
                  <strong>GCBTAS safeguard:</strong> {listed.safeguard}
                </p>
              )}
              {!listed && (
                <p className="privacy-note">
                  Mechanism and explanation written by the publisher; scores are their
                  self-assessment.
                </p>
              )}
              {scores && <DimensionList scores={scores} />}
            </div>
          </details>
        );
      })}
    </div>
  );
}

export type MechanismDraft = {
  name: string;
  explanation: string;
  principles: string[];
  scores: Record<string, string>;
};
export const emptyDraft = (): MechanismDraft => ({
  name: "",
  explanation: "",
  principles: [],
  scores: {},
});
export const draftScores = (draft: { scores: Record<string, string> }) =>
  Object.fromEntries(
    partnershipDimensions.map((d) => [d.key, Number(draft.scores[d.key] ?? 0)]),
  ) as PartnershipScores;

/** Six GCBTAS dimension score selects (1–5). */
export function DimensionScoreFields({
  prefix,
  scores,
  onChange,
}: {
  prefix: string;
  scores: Record<string, string>;
  onChange: (scores: Record<string, string>) => void;
}) {
  return (
    <div className="score-fields">
      {partnershipDimensions.map((d) => (
        <label className="score-field" key={d.key}>
          <span>
            <strong>{d.title}</strong>
            <small>
              {d.principles} — {d.description}
            </small>
          </span>
          <select
            className="field"
            required
            value={scores[d.key] ?? ""}
            aria-label={`${prefix} ${d.title}`}
            onChange={(event) => onChange({ ...scores, [d.key]: event.target.value })}
          >
            <option value="">Score</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

/** Editor for up to 10 member-defined mechanisms: name, explanation, GCBTAS principles and six dimension scores. */
export function CustomMechanismEditor({
  drafts,
  onChange,
  intro,
}: {
  drafts: MechanismDraft[];
  onChange: (drafts: MechanismDraft[]) => void;
  intro: string;
}) {
  const update = (index: number, change: Partial<MechanismDraft>) =>
    onChange(drafts.map((draft, i) => (i === index ? { ...draft, ...change } : draft)));
  return (
    <fieldset className="registration-section">
      <legend>Your own mechanisms</legend>
      <p className="privacy-note">{intro}</p>
      {drafts.map((draft, index) => {
        const complete = partnershipDimensions.every((d) => Number(draft.scores[d.key]) >= 1);
        return (
          <div className="opportunity-card form-stack" key={index}>
            <label>
              Mechanism {index + 1} name
              <input
                className="field"
                required
                minLength={3}
                maxLength={80}
                value={draft.name}
                onChange={(event) => update(index, { name: event.target.value })}
              />
            </label>
            <label>
              Explanation
              <textarea
                className="field"
                required
                minLength={20}
                maxLength={600}
                rows={3}
                value={draft.explanation}
                placeholder="Explain how this mechanism works and what each partner contributes."
                onChange={(event) => update(index, { explanation: event.target.value })}
              />
            </label>
            <details className="mechanism-fold" open={!draft.principles.length}>
              <summary>
                GCBTAS principles this mechanism supports * ({draft.principles.length} selected)
              </summary>
              <div className="choice-grid">
                {gcbtasPrincipleOptions.map((principle) => (
                  <label className="choice-option" key={principle.code}>
                    <input
                      type="checkbox"
                      aria-label={`Mechanism ${index + 1} ${principle.code}`}
                      checked={draft.principles.includes(principle.code)}
                      onChange={(event) =>
                        update(index, {
                          principles: event.target.checked
                            ? [...draft.principles, principle.code]
                            : draft.principles.filter((code) => code !== principle.code),
                        })
                      }
                    />
                    <span>
                      {principle.code} · {principle.title}
                    </span>
                  </label>
                ))}
              </div>
            </details>
            <DimensionScoreFields
              prefix={`Mechanism ${index + 1}`}
              scores={draft.scores}
              onChange={(scores) => update(index, { scores })}
            />
            {complete && <ScorePill scores={draftScores(draft)} selfAssessed />}
            {drafts.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                className="self-start"
                onClick={() => onChange(drafts.filter((_, i) => i !== index))}
              >
                Remove mechanism
              </Button>
            )}
          </div>
        );
      })}
      {drafts.length < maxOtherMechanisms && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => onChange([...drafts, emptyDraft()])}
        >
          Add another mechanism
        </Button>
      )}
    </fieldset>
  );
}

/** Mechanism select with explanation shown for the selected item, and up to 10 member-defined "Other" mechanisms. */
export function MechanismPicker() {
  const [value, setValue] = useState(establishedMechanisms[0]!.name);
  const [drafts, setDrafts] = useState<MechanismDraft[]>([emptyDraft()]);
  const serialised = drafts.map((draft) => ({
    name: draft.name,
    explanation: draft.explanation,
    principles: draft.principles,
    scores: draftScores(draft),
  }));
  return (
    <div className="form-stack">
      <label>
        Partnership mechanism
        <select
          className="field"
          name="mechanism"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        >
          {establishedMechanisms.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name} — GCBTAS {scoreMechanism(item.scores).score}/100
            </option>
          ))}
          <option value={OTHER_MECHANISM}>Other — add your own (up to {maxOtherMechanisms})</option>
        </select>
      </label>
      <MechanismPanel value={value} />
      <UniversalRequirements />
      {value === OTHER_MECHANISM && (
        <>
          <input type="hidden" name="custom_mechanisms" value={JSON.stringify(serialised)} />
          <CustomMechanismEditor
            drafts={drafts}
            onChange={setDrafts}
            intro="Name and explain each mechanism, link it to GCBTAS principles, then score it from 1–5 on each GCBTAS dimension. Community authority below 3 is always flagged."
          />
        </>
      )}
    </div>
  );
}

export { MechanismPanel, ScorePill, UniversalRequirements };
