import { createFileRoute, Link } from "@/companion/router";
import { Award, BadgeCheck, Scale, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/companion/lib/partnerships/platform";
import {
  certificationLevels,
  classificationStandards,
  corePrinciples,
  ratingDimensions,
  ratingGroups,
  rules,
} from "@/companion/lib/partnerships/gcbtas";
import { gcbtasSourceNote, partnershipDimensions } from "@/companion/lib/partnerships/assessment";

export const Route = createFileRoute("/partnerships/certification")({
  head: () =>
    pageHead(
      "GCBTAS assessment & certification",
      "Direct GCBTAS certification for CBT enterprises and certification for private tourism companies (adjusted GCBTAS), assessed through partnership mechanisms, with independent evidence review.",
    ),
  component: Certification,
});

function Certification() {
  return (
    <main>
      <section className="container section">
        <div className="page-intro">
          <div className="eyebrow">EVIDENCE BEFORE RECOGNITION</div>
          <h1 className="page-title">GCBTAS assessment & certification</h1>
          <p>
            A transparent route from registration and self-assessment to independent review.
            Certification is never included with paid membership.
          </p>
        </div>
        <div className="notice-panel">
          <ShieldCheck />
          <p>
            {gcbtasSourceNote} Registration, self-assessment and certification are different states.
          </p>
        </div>
        <div className="certification-tracks">
          <article className="member-card">
            <BadgeCheck className="member-icon" />
            <span className="pill">For CBT enterprises</span>
            <h2>Direct GCBTAS certification</h2>
            <p>
              Complete the GCBTAS certification form: 21 Classification Standards, 50 Rating
              Dimensions and 25 Core CBT Principles.
            </p>
            <details className="mechanism-fold">
              <summary>How it is scored</summary>
              <ul>
                <li>70% Classification + 30% Rating</li>
                <li>Minimum 50% in each component and overall</li>
                <li>Every critical principle must score at least 3/5</li>
                <li>Approved validity of 1–3 years</li>
              </ul>
            </details>
          </article>
          <article className="member-card">
            <Award className="member-icon" />
            <span className="pill">For private tourism companies</span>
            <h2>Certification for private tourism companies (adjusted GCBTAS)</h2>
            <p>
              GCBTAS adjusted for private companies: assessed through the partnership mechanisms
              each company actually uses. It certifies partnership conduct, never community
              ownership or CBT status.
            </p>
            <details className="mechanism-fold">
              <summary>How it is scored</summary>
              <ul>
                <li>
                  Select every partnership mechanism you practise, including up to 10 of your own
                </li>
                <li>Score your practice in each mechanism on six GCBTAS dimensions (1–5)</li>
                <li>Average across all mechanisms × 20</li>
                <li>50–74% Developing · 75–89% Strong · 90–100% Leading</li>
                <li>Community authority must score at least 3/5 in every mechanism</li>
                <li>Independent evidence review; validity of 1–3 years</li>
              </ul>
            </details>
          </article>
        </div>
        <div className="card-actions certification-cta">
          <Button asChild>
            <Link to="/partnerships/certification-application">Start an assessment</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/partnerships/learning">Learn the evidence rules</Link>
          </Button>
        </div>
      </section>

      <section className="container section certification-reference">
        <div className="section-heading">
          <div>
            <div className="eyebrow">THE FULL STANDARD</div>
            <h2>Tap a part to open it</h2>
            <p className="section-subtitle">
              Each item is scored 1–5: not present, weak, moderate, strong or excellent.
            </p>
          </div>
          <Scale className="text-primary" size={34} />
        </div>
        <div className="form-stack">
          <details className="mechanism-fold">
            <summary>
              <strong>The CBT calculation and certification levels</strong>
            </summary>
            <div className="formula-panel">
              <strong>Overall = (Classification % × 0.70) + (Rating % × 0.30)</strong>
              <span>
                Maximum Classification: {rules.maxClassification} · Maximum Rating:{" "}
                {rules.maxRating}
              </span>
              <span>{rules.criticalFailure}</span>
            </div>
            <div className="level-list">
              {certificationLevels.map((level) => (
                <p key={level.level}>
                  <strong>
                    {level.range} · {level.level}
                  </strong>{" "}
                  — {level.description}
                </p>
              ))}
            </div>
          </details>
          <details className="mechanism-fold">
            <summary>
              <strong>21 Classification Standards</strong>
              <span className="pill">Ownership, governance, integrity</span>
            </summary>
            <div className="standards-grid">
              {classificationStandards.map((item) => (
                <details className="standard-item" key={item.id}>
                  <summary>
                    <span>{item.id}</span>
                    {item.title}
                  </summary>
                  <p>{item.objective}</p>
                  <p>
                    <strong>Evidence:</strong> {item.evidence.join("; ")}
                  </p>
                </details>
              ))}
            </div>
          </details>
          <details className="mechanism-fold">
            <summary>
              <strong>50 Rating Dimensions</strong>
              <span className="pill">Service, experience, delivery</span>
            </summary>
            <div className="standards-grid">
              {ratingGroups.map((group) => (
                <details className="standard-item" key={group.n}>
                  <summary>
                    <span>GROUP {group.n}</span>
                    {group.name}
                  </summary>
                  <ol>
                    {ratingDimensions
                      .filter((item) => item.num >= group.from && item.num <= group.to)
                      .map((item) => (
                        <li key={item.id}>
                          <strong>
                            {item.id} · {item.title}
                          </strong>
                          <br />
                          {item.objective}
                        </li>
                      ))}
                  </ol>
                </details>
              ))}
            </div>
          </details>
          <details className="mechanism-fold">
            <summary>
              <strong>25 Core CBT Principles</strong>
              <span className="pill">Integrity filter</span>
            </summary>
            <p className="section-subtitle">{rules.principlesRole}</p>
            <div className="level-list">
              {corePrinciples.map((principle) => (
                <p key={principle.code}>
                  <strong>
                    {principle.code} · {principle.title}
                  </strong>{" "}
                  <span className="pill">{principle.priority}</span>
                  <br />
                  {principle.desc}
                </p>
              ))}
            </div>
          </details>
          <details className="mechanism-fold">
            <summary>
              <strong>Partnership fairness & CBT fit — six dimensions</strong>
            </summary>
            <p className="section-subtitle">
              Both parties can assess an active agreement; one-sided assessments are labelled. The
              same six dimensions score each partnership mechanism and the certification for private
              tourism companies (adjusted GCBTAS). This is a partnership check, not certification.
            </p>
            <div className="level-list">
              {partnershipDimensions.map((dimension) => (
                <p key={dimension.key}>
                  <strong>{dimension.title}</strong>{" "}
                  <span className="pill">{dimension.principles}</span>
                  <br />
                  {dimension.description}
                </p>
              ))}
            </div>
          </details>
        </div>
      </section>
    </main>
  );
}
