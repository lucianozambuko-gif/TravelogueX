import NotFound from "@/pages/NotFound";

/**
 * Catch-all route handler.
 *
 * Pages that need sign-in are wrapped in ProtectedRoute, which already sends
 * signed-out visitors to /login and back again. So an address that matches no
 * route really doesn't exist, for everyone: show the "page not found" page
 * instead of a sign-in form that would lead nowhere.
 */
const NotFoundRoute = () => <NotFound />;

export default NotFoundRoute;
