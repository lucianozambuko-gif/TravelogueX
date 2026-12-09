import { useState, useEffect } from "react";
import { X, Download, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation } from "react-router-dom";

// Pages with their own bottom action bar: the banner would cover it.
const HIDE_ON = [/^\/trip\/new/, /^\/trip\/[^/]+\/edit/];

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "pwa-install-dismissed";
const DISMISS_DURATION_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

export default function InstallPrompt() {
  const { pathname } = useLocation();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // Check if already installed (standalone mode)
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;

    if (standalone) {
      setIsInstalled(true);
      return;
    }

    // Check if dismissed recently
    const dismissedAt = localStorage.getItem(DISMISSED_KEY);
    if (dismissedAt && Date.now() - parseInt(dismissedAt) < DISMISS_DURATION_MS) {
      return;
    }

    // Check if inside iframe (editor preview)
    try {
      if (window.self !== window.top) return;
    } catch {
      return;
    }

    // Skip Vercel preview deployments
    if (window.location.hostname.endsWith(".vercel.app") && window.location.hostname.includes("-git-")) {
      return;
    }

    // Detect iOS
    const ua = navigator.userAgent;
    const iosDevice = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    setIsIOS(iosDevice);

    if (iosDevice) {
      // iOS doesn't support beforeinstallprompt, show manual instructions
      setShowBanner(true);
      return;
    }

    // Listen for the install prompt event
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };

    window.addEventListener("beforeinstallprompt", handler);

    // Listen for successful install
    window.addEventListener("appinstalled", () => {
      setIsInstalled(true);
      setShowBanner(false);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setShowBanner(false);
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setShowBanner(false);
  };

  if (isInstalled || !showBanner || HIDE_ON.some((r) => r.test(pathname))) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 animate-in slide-in-from-bottom-4 duration-300">
      <div className="max-w-md mx-auto bg-card border-2 border-accent/30 rounded-xl shadow-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center shrink-0">
            <Download className="h-5 w-5 text-accent" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display text-sm font-bold text-foreground">
              Install TravelogueX
            </h3>
            <p className="text-xs text-muted-foreground font-body mt-0.5">
              {isIOS
                ? "Tap the Share button, then \"Add to Home Screen\" for the best experience."
                : "Install the app for quick access and a better experience."}
            </p>
            <div className="flex items-center gap-2 mt-3">
              {isIOS ? (
                <div className="flex items-center gap-1.5 text-xs text-accent font-medium">
                  <Share className="h-3.5 w-3.5" />
                  <span>Share → Add to Home Screen</span>
                </div>
              ) : (
                <Button
                  size="sm"
                  onClick={handleInstall}
                  className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs h-8 gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install App
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDismiss}
                className="text-xs text-muted-foreground h-8"
              >
                Not now
              </Button>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
