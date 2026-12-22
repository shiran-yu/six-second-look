import { useEffect } from "react";

/** Asks before the visitor leaves while `message` is set. */
export function useLeaveWarning(message: string | null): void {
  useEffect(() => {
    if (message === null) return;

    // Closing the tab or reloading. Browsers show their own words here.
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();

    // Links inside the app do not unload the page, so they are caught before the router sees them.
    const beforeLink = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      // The results address holds the key, so going there loses nothing.
      if (link === null || link.pathname === "/results") return;
      if (!window.confirm(message)) event.preventDefault();
    };

    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", beforeLink, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", beforeLink, true);
    };
  }, [message]);
}
