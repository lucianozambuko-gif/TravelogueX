import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { CurrencyProvider } from "@/contexts/CurrencyContext";
import Index from "./pages/Index";
import SearchPage from "./pages/SearchPage";
import TripDetail from "./pages/TripDetail";
import MemberProfile from "./pages/MemberProfile";
import DirectoryPage from "./pages/DirectoryPage";
import AboutPage from "./pages/AboutPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import TripEditor from "./pages/TripEditor";
import MessagesPage from "./pages/MessagesPage";
import SubscriptionPage from "./pages/SubscriptionPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import ResultsPage from "./pages/ResultsPage";
import AITripBuilder from "./pages/AITripBuilder";
import AITripDetail from "./pages/AITripDetail";
import AdminDashboard from "./pages/AdminDashboard";
import CompleteProfile from "./pages/CompleteProfile";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import DevResetTestPage from "./pages/DevResetTestPage";
import TermsPage from "./pages/TermsPage";
import PartnerTermsPage from "./pages/PartnerTermsPage";
import PrivacyPage from "./pages/PrivacyPage";
import AccommodationPage from "./pages/AccommodationPage";
import CommunityTourismPage from "./pages/CommunityTourismPage";
import FoodTourismPage from "./pages/FoodTourismPage";
import RestaurantsPage from "./pages/RestaurantsPage";
import FoodExperiencesPage from "./pages/FoodExperiencesPage";
import FoodPartnersPage from "./pages/FoodPartnersPage";
import CompanyPage from "./pages/CompanyPage";
import ListingPage from "./pages/ListingPage";
import PortalsPage from "./pages/PortalsPage";
import DiscoverPage from "./pages/DiscoverPage";
import ArticlesPage from "./pages/ArticlesPage";
import ArticlePage from "./pages/ArticlePage";
import ArticleEditorPage from "./pages/ArticleEditorPage";
import AdvertisePage from "./pages/AdvertisePage";
import GoPage from "./pages/GoPage";
import OutLinkPage from "./pages/OutLinkPage";
import NotFound from "./pages/NotFound";
import NotFoundRoute from "./components/NotFoundRoute";
import TravelpayoutsLoader from "./components/TravelpayoutsLoader";
import ProtectedRoute from "./components/ProtectedRoute";
import OldArticleLink from "./components/OldArticleLink";
import RecoveryRouteGuard from "./components/RecoveryRouteGuard";
import ScrollToTop from "./components/ScrollToTop";
import HelpAssistant from "./components/HelpAssistant";
import InstallPrompt from "./components/InstallPrompt";
import AppErrorBoundary from "./components/AppErrorBoundary";
import ReferralCapture from "./components/ReferralCapture";
import { TransportPage, ThingsToDoPage } from "./pages/ListingDirectoryPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,        // 30s – avoid refetch storms on re-renders
      refetchOnWindowFocus: false,
      retry: (failureCount, error: any) => {
        // Don't retry on 429 rate limits
        if (error?.status === 429) return false;
        return failureCount < 2;
      },
    },
  },
});

const App = () => (
  <AppErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CurrencyProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/trip/:id" element={<TripDetail />} />
              <Route path="/trip/new" element={<TripEditor />} />
              <Route path="/member/:id" element={<MemberProfile />} />
              <Route path="/directory" element={<DirectoryPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/portals" element={<PortalsPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/travel-articles/*" element={<OldArticleLink />} />
              <Route path="/travel-stories" element={<ArticlesPage />} />
              <Route path="/travel-stories/write" element={<ProtectedRoute><ArticleEditorPage /></ProtectedRoute>} />
              <Route path="/travel-stories/:slug" element={<ArticlePage />} />
              <Route path="/advertise" element={<AdvertisePage />} />
              <Route path="/go/:partner" element={<GoPage />} />
              <Route path="/out/:id" element={<OutLinkPage />} />
              <Route path="/out/flight/:id" element={<OutLinkPage flight />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/partner-terms" element={<PartnerTermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/accommodation" element={<AccommodationPage />} />
              <Route path="/community-tourism" element={<CommunityTourismPage />} />
              <Route path="/transport" element={<TransportPage />} />
              <Route path="/things-to-do" element={<ThingsToDoPage />} />
              <Route path="/food-tourism" element={<FoodTourismPage />} />
              <Route path="/restaurants" element={<RestaurantsPage />} />
              <Route path="/food-experiences" element={<FoodExperiencesPage />} />
              <Route path="/food-partners" element={<FoodPartnersPage />} />
              <Route path="/company/:slug" element={<CompanyPage />} />
              <Route path="/listing/:id" element={<ListingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/reset-password" element={<RecoveryRouteGuard><ResetPasswordPage /></RecoveryRouteGuard>} />
              {import.meta.env.DEV && (
                <Route path="/dev/reset-test" element={<DevResetTestPage />} />
              )}
              <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
              <Route path="/bookings" element={<Navigate to="/dashboard?section=bookings" replace />} />
              <Route path="/messages" element={<MessagesPage />} />
              <Route path="/subscription" element={<SubscriptionPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="/ai-trip-builder" element={<ProtectedRoute><AITripBuilder /></ProtectedRoute>} />
              <Route path="/ai-trip/:id" element={<ProtectedRoute><AITripDetail /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
              <Route path="/complete-profile" element={<ProtectedRoute><CompleteProfile /></ProtectedRoute>} />
              {/* Old addresses that now live elsewhere on the site. */}
              <Route path="/partner-portal/*" element={<Navigate to="/dashboard?section=advertising" replace />} />
              <Route path="/ads-admin" element={<Navigate to="/admin?section=advertising" replace />} />
              <Route path="/visibility" element={<Navigate to="/food-partners" replace />} />
              <Route path="/partnerships/*" element={<Navigate to="/portals" replace />} />
              <Route path="*" element={<NotFoundRoute />} />
            </Routes>
            <ReferralCapture />
            <TravelpayoutsLoader />
            <ScrollToTop />
            <HelpAssistant />
            <InstallPrompt />
            
          </BrowserRouter>
        </TooltipProvider>
        </CurrencyProvider>
      </AuthProvider>
    </QueryClientProvider>
  </AppErrorBoundary>
);

export default App;
