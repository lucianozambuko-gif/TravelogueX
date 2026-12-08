import { useEffect, useState } from "react";

/**
 * AutoFullscreen — maximizes the page and hides browser chrome across the
 * entire app. Mounted once at the App root.
 *
 * Browsers REQUIRE a user gesture before granting fullscreen, so we cannot
 * trigger it silently on mount. Instead, we arm global listeners that
 * capture the first click/tap/keypress anywhere on the page and use that
 * gesture to call requestFullscreen(). After fullscreen is engaged (or if
 * the browser refuses), the listeners remove themselves and never fire
 * again for this session.
 *
 * Keyboard accessibility: pressing Enter or Space anywhere also triggers
 * the fullscreen attempt — UNLESS focus is currently inside an editable
 * field (input, textarea, contentEditable, select), in which case we
 * leave the keystroke alone so typing/submitting works normally.
 *
 * No visible button is rendered — the activation is implicit.
 */
const AUTO_FS_KEY = "auto-fullscreen-attempted";

const isEditableTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  // Buttons should still receive Enter/Space normally — but we ALSO want
  // their click to maximize. Returning false here lets the gesture trigger
  // fullscreen; the button's own click handler still runs.
  return false;
};

const AutoFullscreen = () => {
  const [armed, setArmed] = useState(() => {
    if (typeof document === "undefined") return false;
    if (!document.documentElement.requestFullscreen) return false;
    if (document.fullscreenElement) return false;
    if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(AUTO_FS_KEY) === "1") {
      return false;
    }
    return true;
  });

  useEffect(() => {
    if (!armed) return;

    let triggered = false;

    const trigger = async () => {
      if (triggered) return;
      triggered = true;
      try {
        sessionStorage.setItem(AUTO_FS_KEY, "1");
      } catch {
        /* storage may be blocked — non-fatal */
      }
      // Detach listeners eagerly so we don't fire twice.
      detach();
      setArmed(false);
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        /* user/browser denied — give up silently */
      }
    };

    const pointerHandler = () => {
      void trigger();
    };

    const touchHandler = () => {
      void trigger();
    };

    const keyHandler = (e: KeyboardEvent) => {
      // Ignore keystrokes inside editable fields so typing isn't hijacked.
      if (isEditableTarget(e.target)) return;
      // Only Enter/Space (and any other key) outside an input qualifies.
      // We accept any key, but the requirement specifically calls out
      // Enter/Space — those will work anywhere outside inputs.
      void trigger();
    };

    const detach = () => {
      window.removeEventListener("pointerdown", pointerHandler, { capture: true } as EventListenerOptions);
      window.removeEventListener("touchstart", touchHandler, { capture: true } as EventListenerOptions);
      window.removeEventListener("keydown", keyHandler, { capture: true } as EventListenerOptions);
    };

    window.addEventListener("pointerdown", pointerHandler, { capture: true });
    window.addEventListener("touchstart", touchHandler, { capture: true });
    window.addEventListener("keydown", keyHandler, { capture: true });

    return detach;
  }, [armed]);

  return null;
};

export default AutoFullscreen;
