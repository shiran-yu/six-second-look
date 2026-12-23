// Remembers the ticket of a look, so a reload goes on to the questions instead of a second look.

export interface LookMemory {
  read: () => string | null;
  write: (ticket: string) => void;
}

/** A demo is tied to the history entry: reload and Back return to it, the start link does not. */
export const historyMemory: LookMemory = {
  read: () => {
    const saved: unknown = window.history.state;
    if (typeof saved !== "object" || saved === null || !("ticket" in saved)) return null;
    return typeof saved.ticket === "string" ? saved.ticket : null;
  },
  write: (ticket) => window.history.replaceState({ ticket }, ""),
};

/** The name in localStorage under which linkMemory keeps the ticket. */
export function ticketName(slug: string): string {
  return `six-second-look:ticket:${slug}`;
}

/** Makes the next look start fresh. False when storage is blocked, so no ticket can be kept. */
export function forgetTicket(slug: string): boolean {
  try {
    window.localStorage.removeItem(ticketName(slug));
    return true;
  } catch {
    return false;
  }
}

/** A friend's page is tied to its link: opening the link again returns to the same look. */
export function linkMemory(slug: string): LookMemory {
  const name = ticketName(slug);
  return {
    read: () => {
      try {
        return window.localStorage.getItem(name);
      } catch {
        return null;
      }
    },
    write: (ticket) => {
      try {
        window.localStorage.setItem(name, ticket);
      } catch {
        // Storage is blocked: a reload starts a new look.
      }
    },
  };
}
