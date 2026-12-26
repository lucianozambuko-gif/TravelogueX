import { useEffect } from "react";

/** Sets the browser tab's title while a page is open, and puts the old one back after. */
export function usePageTitle(title: string) {
  useEffect(() => {
    const before = document.title;
    document.title = `${title} · TravelogueX`;
    return () => {
      document.title = before;
    };
  }, [title]);
}
