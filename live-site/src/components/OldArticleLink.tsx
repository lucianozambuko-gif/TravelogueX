import { Navigate, useLocation } from "react-router-dom";

/** Travel Stories were called Travel Articles until Dec 2026. Shared links and notifications still use the old address. */
const OldArticleLink = () => {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={pathname.replace(/^\/travel-articles/, "/travel-stories") + search + hash} replace />;
};

export default OldArticleLink;
