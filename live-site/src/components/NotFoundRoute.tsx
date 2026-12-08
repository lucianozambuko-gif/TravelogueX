import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import NotFound from "@/pages/NotFound";

/**
 * Catch-all route handler.
 *
 * If the requested path is unknown AND the user is not signed in, we treat it
 * as a "could-be-protected" deep link and bounce the visitor to /login with a
 * `from` state so they're returned to the original URL after sign-in. This
 * avoids showing a dead-end 404 for routes that may simply be gated behind
 * authentication (e.g. a shared link to a protected resource).
 *
 * Authenticated users see the proper 404 page since, for them, the path truly
 * doesn't exist.
 */
const NotFoundRoute = () => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground font-body">Loading…</p>
      </div>
    );
  }

  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <NotFound />;
};

export default NotFoundRoute;
