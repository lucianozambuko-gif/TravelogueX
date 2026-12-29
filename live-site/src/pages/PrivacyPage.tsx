import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

const PrivacyPage = () => {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 container py-10 max-w-3xl">
        <h1 className="font-display text-3xl font-bold text-foreground mb-2">
          TRAVELOGUEX.COM PRIVACY POLICY
        </h1>
        <p className="text-sm text-muted-foreground mb-8">
          (Applicable to all users of the TravelogueX.com website and services)
        </p>

        <div className="space-y-8 text-foreground/90 text-sm leading-relaxed">
          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">1. Introduction</h2>
            <p>TravelogueX.com ("the Platform") is operated by Uniworks Consulting. We are committed to protecting the privacy and personal information of our users.</p>
            <p className="mt-2">This Privacy Policy explains how we collect, use, store, and protect your personal information when you use the Platform.</p>
            <p className="mt-2">By using TravelogueX.com, you consent to the practices described in this policy.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">2. Information We Collect</h2>
            <p>We may collect the following types of information:</p>
            <h3 className="font-medium text-foreground mt-3 mb-1">2.1 Information You Provide</h3>
            <ul className="list-disc pl-6 space-y-1">
              <li>Full name and display name</li>
              <li>Email address</li>
              <li>Profile information (avatar, biography, website)</li>
              <li>Travel history and countries visited</li>
              <li>Travel stories, photographs, and trip documentation</li>
              <li>Voice recordings and other sound you add to a slide show. Your microphone is used only while you record, and the sound can be heard by anyone who can see the slide.</li>
              <li>Comments, reviews, and interactions</li>
              <li>Consultancy and contact details (if provided)</li>
            </ul>
            <h3 className="font-medium text-foreground mt-3 mb-1">2.2 Information Collected Automatically</h3>
            <ul className="list-disc pl-6 space-y-1">
              <li>Browser type and version</li>
              <li>Device information and operating system</li>
              <li>IP address and approximate location</li>
              <li>Pages visited and time spent on the Platform</li>
              <li>Referring website or source</li>
              <li>Views and clicks on stories, shared trips and ads. To count each visitor once a day we keep a scrambled code made from your account or IP address, which is deleted within three days.</li>
              <li>Videos and live streams in Travel Stories come from YouTube, Facebook, TikTok, Vimeo or Twitch. Their player loads only when you press play, and that service then receives your IP address and may set its own cookies.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">3. How We Use Your Information</h2>
            <p>We use your personal information to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>create and manage your user account</li>
              <li>display your travel profile and content on the Platform</li>
              <li>enable communication between members</li>
              <li>process subscriptions and payments</li>
              <li>improve Platform features and user experience</li>
              <li>send service-related notifications</li>
              <li>enforce our Terms of Use and prevent misuse</li>
              <li>comply with legal obligations</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">4. Legal Basis for Processing</h2>
            <p>We process your personal information on the following legal grounds:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><span className="font-medium">Consent:</span> You have given consent for specific processing activities</li>
              <li><span className="font-medium">Contractual necessity:</span> Processing is necessary to provide the services you requested</li>
              <li><span className="font-medium">Legitimate interest:</span> Processing is necessary for our legitimate business interests</li>
              <li><span className="font-medium">Legal obligation:</span> Processing is required by applicable law</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">5. Data Sharing and Disclosure</h2>
            <p>We do not sell your personal information to third parties.</p>
            <p className="mt-2">We may share your information in the following circumstances:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><span className="font-medium">Public profile data:</span> Your travel profile, countries visited, and published content are visible to other Platform users</li>
              <li><span className="font-medium">Service providers:</span> Trusted third-party providers who assist with hosting, payment processing, and analytics</li>
              <li><span className="font-medium">Legal requirements:</span> When required by law, court order, or government authority</li>
              <li><span className="font-medium">Platform protection:</span> To protect the rights, safety, and security of the Platform and its users</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">6. Data Storage and Security</h2>
            <p>Your personal information is stored on secure servers with appropriate technical and organizational measures in place to prevent unauthorized access, loss, or misuse.</p>
            <p className="mt-2">Security measures include:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Encryption of data in transit and at rest</li>
              <li>Secure authentication protocols</li>
              <li>Regular security assessments</li>
              <li>Access controls and role-based permissions</li>
            </ul>
            <p className="mt-2">While we take reasonable steps to protect your data, no system is completely secure. Users are responsible for maintaining the confidentiality of their account credentials.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">7. Data Retention</h2>
            <p>We retain your personal information for as long as:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>your account remains active</li>
              <li>necessary to provide our services</li>
              <li>required by applicable laws and regulations</li>
            </ul>
            <p className="mt-2">Upon account deletion, we will remove your personal data within a reasonable timeframe, except where retention is required by law.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">8. Your Rights</h2>
            <p>In accordance with applicable data protection laws, including the Protection of Personal Information Act (POPIA), you have the right to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><span className="font-medium">Access:</span> Request a copy of your personal information</li>
              <li><span className="font-medium">Correction:</span> Request correction of inaccurate or incomplete data</li>
              <li><span className="font-medium">Deletion:</span> Request deletion of your personal information</li>
              <li><span className="font-medium">Objection:</span> Object to the processing of your data in certain circumstances</li>
              <li><span className="font-medium">Portability:</span> Request transfer of your data in a structured format</li>
              <li><span className="font-medium">Withdraw consent:</span> Withdraw previously given consent at any time</li>
            </ul>
            <p className="mt-2">To exercise any of these rights, please contact us using the details provided below.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">9. Cookies and Tracking</h2>
            <p>The Platform may use cookies and similar technologies to:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>maintain user sessions and authentication</li>
              <li>remember user preferences</li>
              <li>analyze Platform usage and performance</li>
            </ul>
            <p className="mt-2">Users may manage cookie preferences through their browser settings. Disabling cookies may affect Platform functionality.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">10. Children's Privacy</h2>
            <p>TravelogueX.com is not intended for users under the age of 18 without parental consent.</p>
            <p className="mt-2">We do not knowingly collect personal information from children. If we become aware that a child's data has been collected without appropriate consent, we will take steps to delete it promptly.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">11. Third-Party Links</h2>
            <p>The Platform may contain links to external websites and services.</p>
            <p className="mt-2">We are not responsible for the privacy practices or content of third-party websites. Users are encouraged to review the privacy policies of any external sites they visit.</p>
            <p className="mt-2">When you are signed in and open a booking partner from TravelogueX, we note which partner you opened so it can appear in My bookings. Links to our Travelpayouts partners also carry a random code that contains no name, email or other personal detail; the partner network reports bookings back against that code so we can show their status to you. Tickets and confirmations you upload to My bookings are stored privately and are visible only to you.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">12. Changes to This Policy</h2>
            <p>We may update this Privacy Policy from time to time to reflect changes in our practices or applicable laws.</p>
            <p className="mt-2">Users will be notified of significant changes through the Platform. Continued use of the Platform after changes constitutes acceptance of the updated policy.</p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold text-foreground mb-2">13. Governing Law</h2>
            <p>This Privacy Policy is governed by the laws of the Republic of South Africa, including the Protection of Personal Information Act (POPIA).</p>
          </section>

          <section className="border-t border-border pt-6">
            <h2 className="font-display text-lg font-bold text-foreground mb-2">Contact Us</h2>
            <p>If you have any questions about this Privacy Policy or wish to exercise your data protection rights, please contact:</p>
            <div className="mt-3 space-y-1">
              <p className="font-medium">Uniworks Consulting</p>
              <p>Operating on behalf of TravelogueX.com</p>
              <p>Email: privacy@traveloguex.com</p>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default PrivacyPage;
