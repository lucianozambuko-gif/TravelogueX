import { createFileRoute, Link } from "@/companion/router";
import { pageHead } from "@/companion/lib/partnerships/platform";
import {
  PRIVACY_RESPONSE_DAYS,
  PRIVACY_VERSION,
  informationRegulator,
  responsibleParty,
} from "@/companion/lib/partnerships/privacy";

export const Route = createFileRoute("/partnerships/privacy")({
  head: () =>
    pageHead(
      "Privacy notice (POPIA)",
      "How TravelogueX Partnerships processes personal information under South Africa's Protection of Personal Information Act, and how to use your privacy rights.",
    ),
  component: Privacy,
});

const pending = "To be published before launch";

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="mechanism-fold legal-fold">
      <summary>
        <strong>{title}</strong>
      </summary>
      {children}
    </details>
  );
}

function Privacy() {
  const party = responsibleParty;
  return (
    <main className="container section legal-page">
      <div className="page-intro">
        <div className="eyebrow">POPIA · PRIVACY ACROSS A GLOBAL NETWORK</div>
        <h1 className="page-title">Privacy notice</h1>
        <p>
          Version {PRIVACY_VERSION}. This notice explains how TravelogueX Partnerships processes
          personal information in line with South Africa's Protection of Personal Information Act 4
          of 2013 (POPIA), and how you can use your rights.
        </p>
      </div>
      <div className="prose-content legal-content form-stack">
        <p className="privacy-note">
          Tap a section to open it. Signed-in members can use{" "}
          <Link to="/partnerships/dashboard" className="text-primary">
            Dashboard → Privacy & my data
          </Link>{" "}
          to download, correct or delete their information.
        </p>
        <Fold title="1. Who is responsible for your information">
          <p>
            TravelogueX Partnerships is operated from South Africa. The operator is the responsible
            party under POPIA and has an Information Officer who handles privacy matters.
          </p>
          <dl className="legal-contact">
            <dt>Responsible party</dt>
            <dd>
              {party.name || pending}
              {party.registrationNumber ? ` (${party.registrationNumber})` : ""}
            </dd>
            <dt>Address</dt>
            <dd>{party.address || pending}</dd>
            <dt>Information Officer</dt>
            <dd>{party.informationOfficer || pending}</dd>
            <dt>Privacy email</dt>
            <dd>{party.email ? <a href={`mailto:${party.email}`}>{party.email}</a> : pending}</dd>
            {party.phone && (
              <>
                <dt>Phone</dt>
                <dd>{party.phone}</dd>
              </>
            )}
          </dl>
        </Fold>
        <Fold title="2. Information we collect">
          <p>
            <strong>Account:</strong> email address, password (stored securely by our sign-in
            service) and your consent record.
          </p>
          <p>
            <strong>Registration:</strong> individuals give a display name, country, city or town,
            interests, languages, travel or participation style, a short bio and an optional
            website. CBT enterprises and tourism companies give organisation details, a contact
            person's name, email and phone, ownership, governance and partnership information, and
            optional evidence links.
          </p>
          <p>
            <strong>Participation:</strong> saves, follows, reactions, posts, comments, events,
            learning progress, newsletter choices, partnership opportunities, agreements, fairness
            scores, disputes, certification applications, commercial enquiries and privacy requests.
          </p>
          <p>
            <strong>Not collected:</strong> we do not ask for special personal information such as
            race or ethnic origin, religion, health, political views, biometric data or criminal
            records, or for identity numbers or bank details. Please do not include them in
            free-text answers. Membership is for people aged 18 or older; we do not knowingly
            collect children's information.
          </p>
        </Fold>
        <Fold title="3. Why we use it and our lawful basis">
          <ul>
            <li>
              <strong>Your consent</strong> (given at sign-up): running your account, publishing
              what you choose to publish, and optional newsletters.
            </li>
            <li>
              <strong>Providing the service you joined</strong>: directories, partnership exchange,
              agreements, certification review and learning.
            </li>
            <li>
              <strong>Legitimate interests</strong>: security, preventing abuse, moderating content,
              handling disputes and improving the site.
            </li>
            <li>
              <strong>Legal obligations</strong>: complying with South African law and lawful
              requests.
            </li>
          </ul>
          <p>
            We collect only what these purposes need and do not use your information for unrelated
            purposes.
          </p>
        </Fold>
        <Fold title="4. What is public and what stays private">
          <p>
            Public: only the directory profiles you or your organisation choose to publish, approved
            posts, comments and events, partnership opportunities, and a current approved
            certification level. Visitors worldwide can see these.
          </p>
          <p>
            Private: your email, organisation contact details, evidence links, agreements, scores,
            disputes, applications, enquiries and privacy requests. Only you, the other party to an
            agreement and authorised administrators can see the relevant records. When you express
            interest in an offer, you and its publisher see each other’s name, organisation and
            TravelogueX profile.
          </p>
        </Fold>
        <Fold title="5. Newsletters and direct marketing">
          <p>
            We send newsletters only if you opt in, at sign-up or by choosing Monthly or Weekly in
            your passport settings. You can stop at any time there or by sending a privacy request,
            and every email will include a way to unsubscribe. We never sell or share contact lists
            for others' marketing. No newsletter is sent until an email service is connected.
          </p>
        </Fold>
        <Fold title="6. Who receives your information">
          <p>
            We use service providers (operators under POPIA) bound to protect your information and
            use it only on our instructions: Supabase for sign-in and the database; our website
            hosting provider, which serves the site; and Google Fonts, which receives the technical
            request needed to deliver the site's fonts.
          </p>
          <p>
            We may disclose information where the law requires it or to protect people's safety and
            rights. We do not sell personal information, and paid membership never buys access to
            it.
          </p>
        </Fold>
        <Fold title="7. Transfers outside South Africa">
          <p>
            Our hosted services may store or process information on servers outside South Africa.
            Section 72 of POPIA allows this only where the recipient is bound by a law or agreement
            giving substantially similar protection, or where you consent. The operator is
            confirming these arrangements with each provider and will name the countries and
            safeguards here before launch. By joining, you consent to this transfer.
          </p>
        </Fold>
        <Fold title="8. Scores and automated calculations">
          <p>
            Certification percentages and partnership fairness scores are calculated automatically
            from the answers given. No decision is made by calculation alone: a person reviews every
            certification application before any result is approved. You may ask for a review or
            explain your position through a privacy request.
          </p>
        </Fold>
        <Fold title="9. Visitor analytics and browser storage">
          <p>
            We do not currently run visitor analytics or tracking cookies on this site. If we add an
            analytics service, we will name it here before it starts collecting data.
          </p>
          <p>
            When you sign in, our sign-in service keeps your session in your browser's local storage
            so you stay signed in. It is removed when you sign out.
          </p>
        </Fold>
        <Fold title="10. Security and data breaches">
          <p>
            We protect information with encrypted connections, access controls that limit each
            record to the people entitled to it, and administrator-only review areas. No online
            service is perfectly secure. If we have reasonable grounds to believe your information
            has been accessed by an unauthorised person, we will notify the Information Regulator
            and you as soon as reasonably possible, as section 22 requires.
          </p>
        </Fold>
        <Fold title="11. How long we keep information">
          <p>
            We keep your information while your account is open. When you delete your account, your
            profile, organisation listings, opportunities, saves, follows, posts, comments, events,
            learning records, newsletter choices, applications, enquiries and privacy requests are
            erased straight away. Agreements you joined as the second party are ended; the other
            party keeps their copy of the terms without your profile. Analytics retention is
            described in section 9.
          </p>
        </Fold>
        <Fold title="12. Your rights">
          <ul>
            <li>Ask what information we hold and get a copy — use “Download my information”.</li>
            <li>Correct or update it — edit your registration at any time.</li>
            <li>Delete it — delete your account or ask for specific information to be erased.</li>
            <li>Object to a use of your information, or withdraw consent.</li>
            <li>Stop newsletters and direct marketing at any time.</li>
            <li>Ask for a person to review an automated score.</li>
            <li>Complain to the Information Regulator.</li>
          </ul>
          <p>
            Send requests from{" "}
            <Link to="/partnerships/dashboard" className="text-primary">
              Dashboard → Privacy & my data
            </Link>
            . We may confirm your identity first, and we respond within {PRIVACY_RESPONSE_DAYS}{" "}
            days. Requests made through your dashboard are free.
          </p>
        </Fold>
        <Fold title="13. Complaints to the Information Regulator">
          <p>
            If you are unhappy with how we handle your information, please tell our Information
            Officer first. You may also complain to the {informationRegulator.name}:
          </p>
          <dl className="legal-contact">
            <dt>Complaints</dt>
            <dd>
              <a href={`mailto:${informationRegulator.complaintsEmail}`}>
                {informationRegulator.complaintsEmail}
              </a>{" "}
              (POPIA Form 5)
            </dd>
            <dt>Enquiries</dt>
            <dd>
              <a href={`mailto:${informationRegulator.enquiriesEmail}`}>
                {informationRegulator.enquiriesEmail}
              </a>{" "}
              · {informationRegulator.phone} · toll-free {informationRegulator.tollFree}
            </dd>
            <dt>Address</dt>
            <dd>{informationRegulator.address}</dd>
            <dt>Website</dt>
            <dd>
              <a href={informationRegulator.website} target="_blank" rel="noopener noreferrer">
                inforegulator.org.za
              </a>
            </dd>
          </dl>
        </Fold>
        <Fold title="14. Access to records (PAIA manual)">
          <p>
            The operator's manual under the Promotion of Access to Information Act will explain how
            to request records we hold. It is being prepared and will be available free from the
            Information Officer.{" "}
            {party.email ? "" : "The manual and contact details will be published before launch."}
          </p>
        </Fold>
        <Fold title="15. Members outside South Africa">
          <p>
            TravelogueX Partnerships serves members worldwide. Where your country's privacy law
            gives you further rights, we will honour them on request. Privacy rules differ between
            countries, so the operator obtains legal advice for the markets where it operates.
          </p>
        </Fold>
        <Fold title="16. Changes to this notice">
          <p>
            Material changes get a new version date on this page, and signed-in members are asked to
            confirm the updated notice before continuing. See also the{" "}
            <Link to="/partnerships/terms" className="text-primary">
              terms and conditions
            </Link>
            .
          </p>
        </Fold>
      </div>
    </main>
  );
}
