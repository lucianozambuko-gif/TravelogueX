import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { enforceRecoveryLockout } from "./lib/recoveryLockout";

// Run the recovery-flow guard BEFORE React mounts so the app boots logged-out
// when an abandoned password reset has left tokens behind in localStorage.
enforceRecoveryLockout();


createRoot(document.getElementById("root")!).render(<App />);
