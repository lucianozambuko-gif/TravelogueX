import { Link } from "react-router-dom";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { formatMoney } from "@/lib/consultancyPricing";
import {
  BOOKING_SHARE_PCT, COBRANDING_BONUS_PCT, COMMUNITY_MEMBER_WEIGHT, CREATOR_TIERS, MAX_SHARE_PCT, REFERRAL_EARNING_MONTHS, REFERRAL_WINDOW_DAYS,
  formatFollowers,
} from "@/lib/creatorProgram";
import { PARTNER_PAYOUT_RULES, PARTNER_TERMS_VERSION } from "@/lib/partnerTerms";
import { useWithdrawalSettings } from "@/hooks/useWallet";

const zar = (n: number) => formatMoney(n, "ZAR");

/**
 * The full partner programme terms. The short summary members tick to agree to (src/lib/partnerTerms.ts)
 * must say the same thing. When the meaning changes, bump PARTNER_TERMS_VERSION and partner_terms_current().
 */
const Section = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (
  <section>
    <h2 className="font-display text-lg font-semibold text-foreground mb-2">{n}. {title}</h2>
    <div className="space-y-2">{children}</div>
  </section>
);

const PartnerTermsPage = () => {
  const { data: w } = useWithdrawalSettings();
  // Partner payouts run monthly by EFT from the creator payout minimum (Admin > Creator Payouts).
  const minWithdrawal = w?.creator_payout_min_zar ?? 200;
  const methods = ["bank transfer (EFT)"];
  const holding = PARTNER_PAYOUT_RULES.holdingPeriod ?? "a period TravelogueX confirms before your first payout";
  const schedule = PARTNER_PAYOUT_RULES.payoutSchedule ?? "on a schedule TravelogueX confirms before your first payout";

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 container py-10 max-w-3xl">
        <h1 className="font-display text-3xl font-bold text-foreground mb-2">TravelogueX Partner Programme Terms</h1>
        <p className="text-sm text-muted-foreground mb-8">
          Version {PARTNER_TERMS_VERSION}. These terms apply to members who join the Travel Blogger partner programme in Creator Studio.
          They add to the <Link to="/terms" className="underline">Platform Terms of Use</Link> and the{" "}
          <Link to="/privacy" className="underline">Privacy Policy</Link>.
        </p>

        <div className="space-y-8 text-foreground/90 text-sm leading-relaxed">
          <Section n={1} title="Joining">
            <p>You join by reading the summary in Creator Studio, ticking the box to agree, and pressing Join. We record the date, the version of these terms and the summary you saw.</p>
            <p>To join you need a TravelogueX member account with Plan 2 (Creator), Plan 3 (Business), Plan 4 (Travel Agent) or an active free trial, and you must be at least 18. Each person may have one partner account.</p>
            <p>You take part as an independent partner. Joining does not make you an employee, agent or representative of TravelogueX, and you may not say that it does.</p>
          </Section>

          <Section n={2} title="Your code and links">
            <p>You get a referral code and links to share. Anyone who opens one of your links is remembered as your visitor for {REFERRAL_WINDOW_DAYS} days. If a visitor arrived through more than one partner, the first code counts.</p>
            <p>Clicks, sign-ups and purchases by you, from your own account, do not count.</p>
          </Section>

          <Section n={3} title="What you earn">
            <p>You earn from two things:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Bookings: {BOOKING_SHARE_PCT}%</strong> of the commission TravelogueX receives from bookings with our travel partners (flights, transfers, tours, tickets, eSIMs and others) made through your links. TravelogueX keeps {100 - BOOKING_SHARE_PCT}%. This is the same for every partner, at every tier.</li>
              <li><strong>Plans and listings: a share that depends on your tier</strong>, from TravelogueX plan and priority listing payments made by members you brought to TravelogueX, for {REFERRAL_EARNING_MONTHS} months after they joined through you.</li>
            </ul>
            <p>You reach a tier when both your reach and the income you brought in over the last 90 days meet its level:</p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[480px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr><th className="p-2">Tier</th><th className="p-2">Reach</th><th className="p-2">Income brought in (90 days)</th><th className="p-2">Plans and listings</th></tr>
                </thead>
                <tbody>
                  {CREATOR_TIERS.map((t) => (
                    <tr key={t.name} className="border-t border-border">
                      <td className="p-2 font-semibold">{t.name}</td>
                      <td className="p-2">{t.minReach === 0 ? "Anyone" : `${formatFollowers(t.minReach)}+`}</td>
                      <td className="p-2">{t.minRevenue90d === 0 ? "None" : `${zar(t.minRevenue90d)}+`}</td>
                      <td className="p-2">{t.basePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>Reach is your verified social media followers plus {COMMUNITY_MEMBER_WEIGHT} for each member you brought to TravelogueX. We check follower counts before they count. Your tier can go up or down as these numbers change.</p>
            <p>Your share for each earning is fixed when the earning is recorded. For plans and listings we use your tier (and co-branding, if on) at that moment.</p>
          </Section>

          <Section n={4} title="Only money TravelogueX actually receives">
            <p>Your share is calculated on the commission or payment TravelogueX actually receives, after the partner or payment provider has confirmed it. If a booking is cancelled, refunded, charged back or not paid by the partner, there is no earning, and any pending earning for it is rejected.</p>
            <p>If an earning was already added to your wallet and the money is later reversed, TravelogueX may deduct it from your future earnings.</p>
          </Section>

          <Section n={5} title="Approval and holding period">
            <p>New earnings show as pending in Creator Studio. An earning can be approved once the booking partner has confirmed it and {holding} has passed after the trip date (for memberships and priority listings, after the payment). TravelogueX then approves it and adds it to your wallet, or rejects it with a reason if it does not meet these terms.</p>
          </Section>

          <Section n={6} title="Payouts">
            <p>Approved earnings are paid out {schedule}, in South African rand, when your wallet holds at least {zar(minWithdrawal)}. Smaller balances carry over to the next payout.</p>
            <p>We pay by {methods.join(", ")}, only to an account in your own name. Before your first payout we may ask for your ID number, tax number and proof of your bank account, and we may hold a payout until we can confirm them.</p>
            <p>You are responsible for declaring your earnings and paying any tax on them.</p>
          </Section>

          <Section n={7} title="How you promote TravelogueX">
            <ul className="list-disc pl-6 space-y-1">
              <li>Tell your audience clearly that your links can earn you a commission, as South African advertising rules expect.</li>
              <li>Be honest. Don't make false claims about TravelogueX, our partners, prices or trips.</li>
              <li>Don't book or buy through your own links to earn, use fake or duplicate accounts, or pay for clicks or sign-ups.</li>
              <li>Don't use bots, spam, or misleading ads, and don't bid on the TravelogueX name in search ads.</li>
              <li>Follow the Platform Terms of Use and the rules of the social platforms you post on.</li>
            </ul>
          </Section>

          <Section n={8} title="Co-branding (optional)">
            <p>Co-branding is a separate choice with its own agreement. While it is on, you show the TravelogueX Partner badge or name and your TravelogueX link in the bio of at least one social account you added, and we show a TravelogueX Partner badge on your profile.</p>
            <p>Plan and listing earnings recorded while co-branding is on get {COBRANDING_BONUS_PCT} extra percentage points (for example {CREATOR_TIERS[0].basePct}% becomes {CREATOR_TIERS[0].basePct + COBRANDING_BONUS_PCT}%), up to {MAX_SHARE_PCT}% in total. Your booking share stays {BOOKING_SHARE_PCT}%. You can turn it off at any time; earnings already recorded keep the extra points. If the badge or link is not in your bio, we may pause your partner account until it is.</p>
          </Section>

          <Section n={9} title="What others see and what we keep">
            <p>Your brand name, niche and the social accounts you add, with follower counts, show on your public profile.</p>
            <p>To work out what you are owed, we record clicks on your links (which partner, which page, when, and the member if they are signed in), the members you bring in, your earnings and payouts, and your agreements to these terms. Other members do not see this. We handle personal information under the Privacy Policy and South African data protection law (POPIA).</p>
          </Section>

          <Section n={10} title="Pausing or suspending a partner account">
            <p>If you break these terms, we may pause or suspend your partner account and reject earnings connected to the breach. While paused or suspended, your links still work for visitors but new activity does not earn. We will tell you why, and you can ask us to review the decision.</p>
          </Section>

          <Section n={11} title="Leaving">
            <p>You can leave at any time from Creator Studio. When you leave, your links stop earning, your brand name, niche and Partner badge come off your public profile, and co-branding is turned off.</p>
            <p>Earnings recorded before you left are still reviewed and, if approved, paid out as normal. Your wallet balance stays yours to withdraw. Your code is kept, and you can rejoin later by agreeing to the terms again.</p>
            <p>TravelogueX may close the partner programme with reasonable notice. Earnings recorded before it closes are still paid under these terms.</p>
          </Section>

          <Section n={12} title="Changes to these terms">
            <p>If we change these terms, we show you the new version and ask you to agree again before you continue in Creator Studio. If you don't agree, you can leave the programme. Earnings recorded before the change are paid under the terms that applied when they were recorded.</p>
          </Section>

          <Section n={13} title="Law and questions">
            <p>These terms are governed by the laws of the Republic of South Africa. For questions about the programme, contact TravelogueX through the site.</p>
          </Section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default PartnerTermsPage;
