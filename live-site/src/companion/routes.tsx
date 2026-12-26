/**
 * Routes for the ads ("Stamps"), food tourism and partnerships pages that were
 * moved in from the companion app. Pages load on demand so the rest of the
 * site stays as fast as before.
 */
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from "react";
import { Route } from "react-router-dom";
import type { CompanionRoute } from "./router";

function page(load: () => Promise<{ Route: CompanionRoute }>): LazyExoticComponent<ComponentType> {
  return lazy(() => load().then((m) => ({ default: m.Route.Page })));
}

const Fallback = () => (
  <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
    Loading…
  </div>
);

function el(Component: LazyExoticComponent<ComponentType>) {
  return (
    <Suspense fallback={<Fallback />}>
      <Component />
    </Suspense>
  );
}

const Advertise = page(() => import("./pages/advertise"));
const SignedIn = page(() => import("./pages/_authenticated/route"));
const PartnerPortal = page(() => import("./pages/_authenticated/partner-portal.index"));
const PartnerPortalNew = page(() => import("./pages/_authenticated/partner-portal.new"));
const AdsAdmin = page(() => import("./pages/_authenticated/ads-admin"));
const FoodTourism = page(() => import("./pages/food-tourism"));
const FoodExperiences = page(() => import("./pages/food-experiences"));
const FoodPartners = page(() => import("./pages/food-partners"));
const Restaurants = page(() => import("./pages/restaurants"));
const Visibility = page(() => import("./pages/visibility"));

const Partnerships = page(() => import("./pages/partnerships"));
const PartnershipsIndex = page(() => import("./pages/partnerships.index"));
const PartnershipsAbout = page(() => import("./pages/partnerships.about"));
const PartnershipsCertification = page(() => import("./pages/partnerships.certification"));
const PartnershipsCommunity = page(() => import("./pages/partnerships.community"));
const PartnershipsCompanies = page(() => import("./pages/partnerships.companies"));
const PartnershipsEvents = page(() => import("./pages/partnerships.events"));
const PartnershipsExplore = page(() => import("./pages/partnerships.explore"));
const PartnershipsIndividuals = page(() => import("./pages/partnerships.individuals"));
const PartnershipsJoin = page(() => import("./pages/partnerships.join"));
const PartnershipsLearning = page(() => import("./pages/partnerships.learning"));
const PartnershipsMembership = page(() => import("./pages/partnerships.membership"));
const PartnershipsOpportunities = page(() => import("./pages/partnerships.opportunities"));
const PartnershipsPrivacy = page(() => import("./pages/partnerships.privacy"));
const PartnershipsStories = page(() => import("./pages/partnerships.stories"));
const PartnershipsTerms = page(() => import("./pages/partnerships.terms"));
const Member = page(() => import("./pages/partnerships._member"));
const MemberAdmin = page(() => import("./pages/partnerships._member.admin"));
const MemberAgreements = page(() => import("./pages/partnerships._member.agreements"));
const MemberCertificationApplication = page(
  () => import("./pages/partnerships._member.certification-application"),
);
const MemberDashboard = page(() => import("./pages/partnerships._member.dashboard"));
const MemberPassport = page(() => import("./pages/partnerships._member.passport"));

export const companionRoutes = (
  <>
    <Route path="/advertise" element={el(Advertise)} />
    <Route element={el(SignedIn)}>
      <Route path="/partner-portal" element={el(PartnerPortal)} />
      <Route path="/partner-portal/new" element={el(PartnerPortalNew)} />
      <Route path="/ads-admin" element={el(AdsAdmin)} />
    </Route>
    <Route path="/food-tourism" element={el(FoodTourism)} />
    <Route path="/food-experiences" element={el(FoodExperiences)} />
    <Route path="/food-partners" element={el(FoodPartners)} />
    <Route path="/restaurants" element={el(Restaurants)} />
    <Route path="/visibility" element={el(Visibility)} />
    <Route path="/partnerships" element={el(Partnerships)}>
      <Route index element={el(PartnershipsIndex)} />
      <Route path="about" element={el(PartnershipsAbout)} />
      <Route path="certification" element={el(PartnershipsCertification)} />
      <Route path="community" element={el(PartnershipsCommunity)} />
      <Route path="companies" element={el(PartnershipsCompanies)} />
      <Route path="events" element={el(PartnershipsEvents)} />
      <Route path="explore" element={el(PartnershipsExplore)} />
      <Route path="individuals" element={el(PartnershipsIndividuals)} />
      <Route path="join" element={el(PartnershipsJoin)} />
      <Route path="auth" element={el(PartnershipsJoin)} />
      <Route path="learning" element={el(PartnershipsLearning)} />
      <Route path="membership" element={el(PartnershipsMembership)} />
      <Route path="opportunities" element={el(PartnershipsOpportunities)} />
      <Route path="privacy" element={el(PartnershipsPrivacy)} />
      <Route path="stories" element={el(PartnershipsStories)} />
      <Route path="terms" element={el(PartnershipsTerms)} />
      <Route element={el(Member)}>
        <Route path="admin" element={el(MemberAdmin)} />
        <Route path="agreements" element={el(MemberAgreements)} />
        <Route path="certification-application" element={el(MemberCertificationApplication)} />
        <Route path="dashboard" element={el(MemberDashboard)} />
        <Route path="passport" element={el(MemberPassport)} />
      </Route>
    </Route>
  </>
);
