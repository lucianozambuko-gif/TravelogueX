import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

const TermsPage = () => {
  const { hash } = useLocation();

  // Links such as /terms#payments open at that section.
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 container py-10 max-w-3xl">
        <h1 className="font-display text-3xl font-bold text-foreground mb-2">
          TRAVELOGUEX.COM PLATFORM TERMS OF USE
        </h1>
        <p className="text-sm text-muted-foreground mb-8">
          (Applicable to all users of the TravelogueX.com website and services)
        </p>

        <div className="space-y-8 text-foreground/90 text-sm leading-relaxed">
          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">1. Acceptance of Terms</h2>
            <p>By accessing or using the TravelogueX.com platform, users agree to comply with these Terms and Conditions of Use.</p>
            <p className="mt-2">If a user does not agree with these terms, they must discontinue use of the platform immediately.</p>
            <p className="mt-2">Uniworks Consulting operates the platform on behalf of the TravelogueX.com</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">2. Purpose of the Platform</h2>
            <p>TravelogueX.com provides a digital space where users may:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>curate and archive travel histories</li>
              <li>document destinations visited</li>
              <li>share travel stories and experiences</li>
              <li>create a digital portfolio of travel journeys</li>
            </ul>
            <p className="mt-2">The platform is intended for personal storytelling, community engagement, and travel documentation.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">3. User Eligibility</h2>
            <p>Users must:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>be at least 18 years old or have parental consent</li>
              <li>provide accurate account information</li>
              <li>comply with applicable laws when using the platform</li>
            </ul>
            <p className="mt-2">TravelogueX.com reserves the right to suspend or terminate accounts that violate these conditions.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">4. User-Generated Content</h2>
            <p>Users may upload content including:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>travel stories</li>
              <li>photographs</li>
              <li>travel history records</li>
              <li>comments and interactions</li>
            </ul>
            <p className="mt-2">By submitting content, users confirm that:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>they own the rights to the content or have permission to share it</li>
              <li>the content does not infringe on copyright, trademark, or privacy rights</li>
            </ul>
            <p className="mt-2">Users grant TravelogueX.com a non-exclusive license to display and distribute such content on the platform.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">5. Prohibited Activities</h2>
            <p>Users may not:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>upload false or misleading travel claims</li>
              <li>post defamatory or abusive content</li>
              <li>upload copyrighted material without permission</li>
              <li>use the platform for illegal activities</li>
              <li>attempt to hack, disrupt, or damage the platform</li>
              <li>collect personal data from other users without consent</li>
            </ul>
            <p className="mt-2">TravelogueX.com may remove content or suspend accounts that violate these rules.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">6. Intellectual Property</h2>
            <p>All intellectual property related to the platform—including:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>software</li>
              <li>platform design</li>
              <li>branding</li>
              <li>trademarks</li>
              <li>databases</li>
            </ul>
            <p className="mt-2">belongs to Uniworks Consulting.</p>
            <p className="mt-2">Users may not copy, reproduce, or commercially exploit platform content without permission.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">7. Privacy and Data Protection</h2>
            <p>TravelogueX.com collects limited user information to provide platform services.</p>
            <p className="mt-2">Personal information will be processed in accordance with applicable data protection laws, including:</p>
            <p className="mt-2 font-medium">Protection of Personal Information Act</p>
            <p className="mt-2">User data will not be sold or shared with third parties without lawful consent except where required by law.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">8. Platform Availability</h2>
            <p>TravelogueX.com makes reasonable efforts to maintain platform availability.</p>
            <p className="mt-2">However, the platform may occasionally be unavailable due to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>maintenance</li>
              <li>technical issues</li>
              <li>system upgrades</li>
              <li>external disruptions</li>
            </ul>
            <p className="mt-2">The platform does not guarantee uninterrupted service.</p>
          </section>

          <div className="border-t border-border pt-6">
            <h2 className="font-display text-xl font-bold text-foreground mb-4">PLATFORM DISCLAIMERS</h2>
          </div>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">9. General Disclaimer</h2>
            <p>The TravelogueX.com platform is provided "as is" and "as available."</p>
            <p className="mt-2">Uniworks Consulting makes no warranties regarding:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>accuracy of user-generated content</li>
              <li>reliability of travel information</li>
              <li>uninterrupted platform operation</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">10. User Content Disclaimer</h2>
            <p>Travel experiences, stories, and recommendations posted on the platform are created by users.</p>
            <p className="mt-2">Uniworks Consulting:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>does not verify the accuracy of such content</li>
              <li>is not responsible for errors or misleading information</li>
              <li>is not liable for decisions made based on user posts</li>
            </ul>
            <p className="mt-2">Users rely on such information at their own discretion.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">11. External Links Disclaimer</h2>
            <p>The platform may contain links to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>tourism services</li>
              <li>travel providers</li>
              <li>third-party websites</li>
            </ul>
            <p className="mt-2">TravelogueX.com does not control or endorse these services.</p>
            <p className="mt-2">Uniworks Consulting is not responsible for the content, safety, or reliability of external websites.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">12. Travel Risk Disclaimer</h2>
            <p>Travel activities involve inherent risks.</p>
            <p className="mt-2">TravelogueX.com is not responsible for any injuries, losses, or damages arising from:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>travel decisions</li>
              <li>tourism activities</li>
              <li>reliance on travel information posted on the platform</li>
            </ul>
            <p className="mt-2">Users are responsible for making their own travel decisions.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">13. Data Accuracy Disclaimer</h2>
            <p>Travel maps, travel statistics, and other visualizations on the platform are provided for informational purposes only.</p>
            <p className="mt-2">TravelogueX.com does not guarantee their complete accuracy.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">14. Limitation of Liability</h2>
            <p>To the maximum extent permitted by law:</p>
            <p className="mt-2">Uniworks Consulting and the TravelogueX.com shall not be liable for:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>indirect damages</li>
              <li>financial losses</li>
              <li>reputational harm</li>
              <li>data loss</li>
              <li>platform interruptions</li>
            </ul>
            <p className="mt-2">arising from the use of the platform.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">15. Indemnity</h2>
            <p>Users agree to indemnify and hold harmless:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Uniworks Consulting</li>
              <li>the TravelogueX.com joint venture partners</li>
              <li>developers and platform administrators</li>
            </ul>
            <p className="mt-2">against claims arising from:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>misuse of the platform</li>
              <li>infringement of third-party rights</li>
              <li>unlawful user conduct.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">16. Account Termination</h2>
            <p>TravelogueX.com may suspend or terminate user accounts if users:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>violate platform rules</li>
              <li>engage in illegal conduct</li>
              <li>attempt to disrupt the platform.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">17. Platform Modifications</h2>
            <p>TravelogueX.com reserves the right to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>modify platform features</li>
              <li>update policies</li>
              <li>introduce new services</li>
            </ul>
            <p className="mt-2">at any time without prior notice.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">18. Governing Law</h2>
            <p>These Terms of Use shall be governed by the laws of the Republic of South Africa.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">19. Travel Stories and Advertising</h2>
            <p>Members may publish Travel Stories and buy advertisements on the platform. The rules on user content and prohibited activities above apply to both.</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Authors and advertisers must own, or have permission to use, the text, pictures, videos and live streams they publish.</li>
              <li>Videos and live streams stay on the service that hosts them, such as YouTube, and that service's own terms also apply.</li>
              <li>TravelogueX.com may hide a story that breaks these terms.</li>
              <li>Every advertisement is checked before it can run, is labelled as sponsored, and may be refused or stopped if it breaks these terms.</li>
              <li>An advertisement runs for the time or number of clicks paid for and then stops. It does not renew by itself.</li>
              <li>TravelogueX.com does not guarantee a number of views, clicks or bookings, and is not a party to any arrangement between an advertiser and a user.</li>
            </ul>
          </section>

          <section id="payments" className="scroll-mt-24">
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">20. Payments, Subscriptions and Refunds</h2>
            <p>
              <strong>Plans and priority listings.</strong> Membership plans and priority listing slots are paid in
              advance, once a year, or month by month for the Travel Agent plan. They do not renew automatically: when
              your period ends, you choose whether to pay again.
            </p>
            <p className="mt-2">
              <strong>Free days.</strong> New members get 7 days free on the plan that matches their account type. You
              are not charged for the free days.
            </p>
            <p className="mt-2">
              <strong>How payments work.</strong> Card and Instant EFT payments are processed by PayFast in South African
              rand (ZAR); where offered, you may also pay by bank transfer (EFT). TravelogueX.com does not see or store
              your card details. Prices shown in other currencies are estimates; the ZAR amount on the PayFast page is
              what you pay.
            </p>
            <p className="mt-2">
              <strong>Refunds.</strong> You may cancel a membership plan or priority listing and receive a full refund if
              you ask within 7 days of paying. After 7 days, payments are not refundable for the rest of the period,
              except where the law requires otherwise. An advertisement that has not started running can be cancelled
              for a full refund. If you were charged twice or charged the wrong amount, we refund the difference.
            </p>
            <p className="mt-2">
              Approved refunds are paid back to the original payment method, usually within 10 business days.
            </p>
            <p className="mt-2">
              <strong>Arrangements with other members.</strong> TravelogueX.com does not take payments between members.
              Consultancy, quotes and bookings with another member are arranged and paid directly with that member, and
              any refund is between you and them.
            </p>
            <p className="mt-2">
              <strong>Asking for a refund.</strong> Please{" "}
              <Link to="/contact" className="text-accent hover:underline">contact us</Link> with the email address on
              your account and your payment reference.
            </p>
          </section>

          <section className="border-t border-border pt-6">
            <h2 className="font-display text-lg font-bold text-foreground mb-2">WEBSITE DISCLAIMER NOTICE</h2>
            <p className="font-medium">Disclaimer:</p>
            <p className="mt-2">
              TravelogueX.com provides a platform for users to document and share travel experiences. The platform does not verify the accuracy of user-generated content and accepts no responsibility for decisions made based on such information. Travel involves inherent risks, and users should exercise independent judgment when planning travel activities. Uniworks Consulting and TravelogueX.com are not liable for losses, damages, or disruptions arising from the use of the platform.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default TermsPage;
