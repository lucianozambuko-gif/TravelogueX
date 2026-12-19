import { createFileRoute, Link } from "@/companion/router";
import { pageHead } from "@/companion/lib/partnerships/platform";

export const Route = createFileRoute("/partnerships/terms")({
  head: () =>
    pageHead(
      "Terms and conditions",
      "Terms for global TravelogueX Partnerships membership, directories, community content, events, partnerships and disputes.",
    ),
  component: Terms,
});

function Terms() {
  return (
    <main className="container section legal-page">
      <div className="page-intro">
        <div className="eyebrow">CLEAR RULES. FAIR PARTICIPATION.</div>
        <h1 className="page-title">Terms and conditions</h1>
        <p>
          Last updated 14 November 2026. These terms apply to TravelogueX Partnerships members and
          visitors worldwide.
        </p>
      </div>
      <div className="prose-content legal-content form-stack">
        <p className="privacy-note">Tap a section to open it.</p>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>1. About this platform</strong>
          </summary>
          <p>
            TravelogueX Partnerships is a global discovery, learning, community and partnership
            platform for community-based tourism enterprises and projects, tourism companies and
            individual members. It is not a travel agency, accommodation marketplace, transport
            provider, charity, investment adviser or official travel-document issuer.
          </p>
          <p>
            By creating an account or using member services, you agree to these terms and the{" "}
            <Link to="/partnerships/privacy">privacy policy</Link>. If you use the platform for an
            organisation, you confirm that you may provide its registration details and manage its
            profile.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>2. Accounts and membership categories</strong>
          </summary>
          <p>
            Provide accurate, current information and protect your sign-in credentials. Choose the
            membership category that matches your participation. You are responsible for activity
            reasonably attributable to your account and must tell the operator if you suspect
            unauthorised access.
          </p>
          <p>
            CBT enterprises never pay for anything on TravelogueX Partnerships. Individual discovery
            and company registration are free. Optional annual plans for private tourism companies
            and individual subscribers may be offered in euros to members worldwide. Prices and
            benefits must be shown before any purchase. Paid membership never buys verification, a
            partnership, an impact rating or control over a community enterprise. Network Supporter
            membership supports the platform only and is not a donation to any CBT enterprise.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>3. Directories, verification and external information</strong>
          </summary>
          <p>
            Members control whether their eligible profiles are published. Registration means that
            information was supplied by a member; it does not by itself establish independent
            verification. “Verified” means only that an administrator completed the platform’s
            documented review at a particular time. It is not a guarantee of quality, solvency,
            safety, legality, community consent or future conduct.
          </p>
          <p>
            GCBTAS tier and ownership details at registration are self-declared. CBT certification
            uses the published 21 Classification Standards, 50 Rating Dimensions, 25 Core Principles
            and provisional 70:30 weighting and thresholds. A calculated or self-assessed result is
            not certification. Only a current, independently reviewed approval may be shown as
            certified.
          </p>
          <p>
            Private tourism companies may receive certification for private tourism companies
            (adjusted GCBTAS), assessed through the partnership mechanisms they use. This does not
            certify them as CBT, community-owned or community-controlled. Paid membership,
            sponsorship and training purchases cannot influence assessment scores, verification or
            certification.
          </p>
          <p>
            External websites and organiser links are operated by third parties. Review their own
            terms, privacy practices, accessibility, safety and cancellation arrangements before
            using them.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>4. No travel bookings or financial-impact promises</strong>
          </summary>
          <p>
            TravelogueX Partnerships does not sell consumer travel, accommodation or transport
            bookings. Saving, following, learning, attending an event or supporting the platform
            does not itself generate income, donations, carbon offsets or measurable community
            impact. Do not present digital badges or participation records as evidence of financial
            contribution or professional accreditation.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>5. Community content and events</strong>
          </summary>
          <p>
            You retain ownership of stories, discussions, comments and events you submit. You give
            TravelogueX Partnerships a nonexclusive, worldwide licence to host, review, display and
            share that content for platform operation and promotion, without transferring ownership
            of your organisation or community assets.
          </p>
          <p>
            Do not submit unlawful, discriminatory, harassing, deceptive, infringing, sexually
            exploitative or spam content; private contact or identity documents without permission;
            fabricated partnerships, testimonials, events or impact; or content that endangers
            community members. Images must not show people’s faces. New contributions, comments and
            events may require moderator approval and may be rejected or removed.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>6. Fair partnership rules</strong>
          </summary>
          <p>
            Partnerships must be voluntary, transparent and nonexclusive by default. Clearly
            document responsibilities, contributions, financial arrangements, commissions and
            termination options. Do not use a partnership to transfer community ownership or
            decision-making without lawful, informed community consent.
          </p>
          <p>
            An accepted expression of interest is not an active agreement. An agreement becomes
            active only when both parties confirm the documented terms. Either party may terminate
            an active agreement through the platform, without affecting obligations that already
            legally exist between the parties.
          </p>
          <p>
            Each participant may score an active partnership for fairness and CBT-goal fit. Scores
            are participant judgements, not verified impact or certification. Combined scores
            average the parties’ dimension scores; one-sided assessments are identified. A low
            community-authority score remains a critical concern regardless of the total.
          </p>
          <p>
            Members are responsible for their own due diligence, licences, insurance, tax,
            employment, safeguarding and contractual compliance. TravelogueX Partnerships is not a
            party to member agreements unless a separate written document expressly says so.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>7. Disputes and moderation decisions</strong>
          </summary>
          <p>
            Either party may report a partnership dispute. Administrators may review platform
            records, request relevant evidence, record an outcome and restrict platform features.
            This process is not a court, arbitration, legal advice or a guarantee of recovery.
            Nothing prevents a party from using an available legal remedy.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>8. Learning, events and digital passport</strong>
          </summary>
          <p>
            Learning completion, event interest, saves, follows and badges record platform activity
            only. Event details can change; confirm them with the organiser. TravelogueX
            Partnerships does not promise that an event will take place or that participation
            produces a particular outcome.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>9. Acceptable use and suspension</strong>
          </summary>
          <p>
            Do not scrape private information, bypass access controls, impersonate others,
            manipulate verification or engagement records, interfere with the service, upload
            malicious code or use member data for unrelated marketing. Accounts or content may be
            restricted where reasonably necessary to protect members, communities or the platform.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>10. Availability, changes and liability</strong>
          </summary>
          <p>
            The platform is provided on an “as available” basis. Features may change, and
            uninterrupted availability or a particular partnership outcome is not guaranteed.
            Nothing in these terms excludes liability or consumer rights that cannot lawfully be
            excluded. To the extent permitted by law, TravelogueX Partnerships is not liable for
            member-to-member agreements, third-party events, external websites or indirect losses.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>11. Governing law and global members</strong>
          </summary>
          <p>
            These terms are governed by the laws of South Africa. Mandatory consumer protections
            that apply in a member’s country remain unaffected. Courts with jurisdiction under
            applicable law may hear disputes.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>12. How the platform is funded</strong>
          </summary>
          <p>
            The platform operator earns revenue in up to six ways. Mainly from private tourism
            companies: optional company subscriptions, clearly labelled premium company listings,
            featured opportunities and promoted events, and disclosed sponsorships. From
            individuals: optional Plus and Supporter memberships. As a small secondary service,
            occasional paid workshops or advisory. CBT enterprises are never charged, and paid
            services are not offered to CBT accounts.
          </p>
          <p>
            A premium listing appears only in a separate, labelled featured row of the company
            directory. Featured opportunities are labelled “Featured · paid” and shown first in the
            exchange; promoted events are labelled “Promoted · paid” and must still pass moderation.
            None of these changes verification, certification, partnership scores or
            fair-partnership rules.
          </p>
          <p>
            The operator does not give, collect, hold or pass on donations or other money for CBT
            projects. TravelogueX Partnerships supports CBT enterprises only through free website
            features such as directory listings, the partnership exchange, certification review,
            learning and events.
          </p>
          <p>
            An enquiry is not a purchase or a confirmed service. Before payment, a written offer
            must identify the supplier, deliverables, price, currency, taxes, dates and cancellation
            or refund terms. Checkout is currently unavailable.
          </p>
          <p>
            Sponsors cannot purchase verification, favourable directory ranking, editorial approval
            or community control. Sponsored and premium placements are always clearly labelled and
            separated from ordinary directory results. Tailored services depend on operator
            availability and do not guarantee partnerships, income, accreditation or impact.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>13. Location data</strong>
          </summary>
          <p>
            Country, city, town and settlement suggestions combine the country-state-city dataset
            with the{" "}
            <a
              href="https://www.geonames.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary"
            >
              GeoNames geographical database
            </a>
            , made available under Creative Commons Attribution 4.0. Place names are provided as
            aids, not assertions about boundaries or community authority. Members may enter an
            unlisted village, township, rural area or local community.
          </p>
        </details>
        <details className="mechanism-fold legal-fold">
          <summary>
            <strong>14. Contact and review</strong>
          </summary>
          <p>
            Members can manage their profiles and participation records through their account.
            Privacy requests can be made from your dashboard under “Privacy & my data”; see the{" "}
            <Link to="/partnerships/privacy">privacy notice</Link> for the Information Officer and
            your rights under POPIA. The operator must publish its legal name and contact address
            before public launch. These terms are platform documentation, not a substitute for
            review by a qualified lawyer in the markets where the platform operates.
          </p>
        </details>
      </div>
    </main>
  );
}
