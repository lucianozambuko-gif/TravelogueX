import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { shouldLoadTravelpayouts, TRAVELPAYOUTS_SCRIPT_SRC } from "@/lib/travelpayouts";

/**
 * Loads the Travelpayouts script (project 614158) only on public browsing
 * pages. On account pages (dashboard, admin, messages, sign-in, plans) it
 * opened partner sites such as Klook in a new tab when members clicked menu
 * buttons. Once loaded it stays for that tab, so a visitor who starts on a
 * public page and then signs in can still see it until they reload; the
 * pop-up itself is a setting in the Travelpayouts dashboard.
 */
const TravelpayoutsLoader = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!shouldLoadTravelpayouts(pathname)) return;
    if (document.querySelector(`script[src="${TRAVELPAYOUTS_SCRIPT_SRC}"]`)) return;
    const script = document.createElement("script");
    script.async = true;
    script.setAttribute("data-cmp-ab", "2");
    script.src = TRAVELPAYOUTS_SCRIPT_SRC;
    document.head.appendChild(script);
  }, [pathname]);
  return null;
};

export default TravelpayoutsLoader;
