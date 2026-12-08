import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { useAuth } from "@/contexts/AuthContext";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isReady } = useAuth();

  useEffect(() => {
    console.warn(
      "404: route not matched —",
      location.pathname + location.search + location.hash
    );
  }, [location.pathname, location.search, location.hash]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />

      <main className="flex-1 flex items-center justify-center px-6 py-16">
        <div className="max-w-md w-full text-center">
          <p className="font-display text-6xl font-bold text-accent mb-2">
            404
          </p>
          <h1 className="font-display text-2xl font-bold text-foreground mb-3">
            Page not found
          </h1>
          <p className="text-sm text-muted-foreground font-body mb-6 break-all">
            We couldn't find{" "}
            <span className="text-foreground">{location.pathname}</span>.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild className="font-body">
              <Link to="/">Go to Home</Link>
            </Button>
            {isReady && !user ? (
              <Button asChild variant="outline" className="font-body">
                <Link to="/login">Sign In</Link>
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => navigate(-1)}
                className="font-body"
              >
                Go Back
              </Button>
            )}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
};

export default NotFound;
