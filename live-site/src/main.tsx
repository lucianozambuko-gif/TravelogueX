import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { enforceRecoveryLockout } from "./lib/recoveryLockout";
import { enforceDomainFallback } from "./lib/domainFallback";

// Run the recovery-flow guard BEFORE React mounts so the app boots logged-out
// when an abandoned password reset has left tokens behind in localStorage.
enforceRecoveryLockout();

// If the user landed on a custom domain that is missing SPA fallback for
// /reset-password, bounce them to the Lovable-hosted equivalent so the
// recovery tokens in the URL hash still resolve. Fire-and-forget — if the
// host is healthy this resolves to a no-op.
void enforceDomainFallback();

createRoot(document.getElementById("root")!).render(<App />);
